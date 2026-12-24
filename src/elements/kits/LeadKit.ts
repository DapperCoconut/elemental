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

const BOTH: Owner[] = ['player', 'npc'];

export const LEAD_ELEMENT_ID = 'lead';
export const LEAD_ID = {
  handgun: 'lead-handgun',
  barrage: 'lead-barrage',
  accumulate: 'lead-accumulate',
  disposal: 'lead-disposal',
  builder: 'lead-builder',
};

// ── Hand Gun (Click) ──────────────────────────────────────────────────────────
const SLUG_SPEED = 950;
const SLUG_BACK_SPEED = 900;
const SLUG_DMG = 14;
const SLUG_BACK_DMG = 10;
const SLUG_HIT_PAD = 7;
/** The slug can't be recalled until it has flown this long. */
const SLUG_MIN_FLIGHT_MS = 120;
/** Off the screen: the gunman forms a new slug, and this long it takes. */
const RELOAD_MS = 2000;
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

interface GunDef {
  name: string;
  emoji: string;
  desc: string;
  /** Rounds in a magazine — what Disposal turns into shrapnel. */
  mag: number;
  shrapnel: number;
}

export const LEAD_GUNS: Record<GunType, GunDef> = {
  pistol: { name: 'Pistol', emoji: '🔫', desc: 'One basic bullet. 14 damage.', mag: 8, shrapnel: 8 },
  ar: { name: 'AR', emoji: '🪖', desc: 'A burst of 3 weaker bullets. 7 each.', mag: 30, shrapnel: 18 },
  rifle: { name: 'Hunting Rifle', emoji: '🎯', desc: 'One strong hitscan shot. 32 damage.', mag: 5, shrapnel: 6 },
  shotgun: { name: 'Shotgun', emoji: '💥', desc: '7 close-range pellets. 5 each.', mag: 6, shrapnel: 12 },
  mg: { name: 'Machine Gun', emoji: '⚙️', desc: 'An inaccurate barrage of 12 bullets. 4 each.', mag: 100, shrapnel: 26 },
};
export const LEAD_GUN_TYPES: GunType[] = ['pistol', 'ar', 'rifle', 'shotgun', 'mg'];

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
const SHARD_BURST_DMG = 6;
const SHARD_RECALL_DMG = 8;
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
const BUILDER_DMG_MULT = 2;
const BUILDER_SPREAD = 0.52;
const BUILDER_SPEED = 820;
/** After the intake closes the shotgun stays loaded this long; then it goes off on its own. */
const BUILDER_LOADED_MS = 10000;
const BUILDER_OWN_PELLETS = 6;
const BUILDER_OWN_DMG = 6;

// Focuses
/** Homecoming: the slug learns its way home, and hits harder each time it gets there. */
const HOMECOMING_PER_CATCH = 2;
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
const SCRAP_STEP_DMG = 4;
const SCRAP_RECALL_DMG = 5;
const SCRAP_ARSENAL = 2;
const SCRAP_MAX = 60;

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
}

type ShardPhase = 'burst' | 'rest' | 'toUser' | 'past' | 'toAim' | 'loose';
interface Shard {
  x: number; y: number; vx: number; vy: number;
  phase: ShardPhase;
  at: number;
  until: number;
  hit: Set<Fighter>;
  spin: number;
  travelled: number;
}

interface Held { type: GunType; x: number; y: number; ang: number; flashAt: number; recoil: number }
interface Thrown { type: GunType; x0: number; y0: number; x1: number; y1: number; born: number; dur: number }
interface Queued { at: number; gun: Held; kind: 'ar' | 'mg'; tx: number; ty: number }
interface Tracer { x0: number; y0: number; x1: number; y1: number; born: number }
interface Blast { x: number; y: number; born: number; seed: number }

interface Side {
  slug: Slug | null;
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
}

const makeSide = (): Side => ({
  slug: null, reloadUntil: 0, catches: 0, arsenal: [], selected: 0, shards: [], thrown: [], queued: [], tracers: [], blasts: [],
  intakeUntil: 0, captured: [], loadedUntil: 0, builderFlashAt: 0, flashAt: 0,
});

interface MenuCard { x: number; y: number; w: number; h: number; type: GunType }

/**
 * Lead — a shady gunman who makes magic and guns work together. See `src/elements/lead.ts`.
 *
 * - **Hand Gun** — the slug over the hand flies straight and pierces; a recast arcs it home
 *   (piercing again). Lost off the screen, a new one takes 2s to form. The recast also calls in
 *   every bit of Disposal shrapnel lying on the field: it arcs to the gunman, flies past him and
 *   curls back onto the cursor.
 * - **Barrage of Lead** — every collected gun fires at once from where it floats.
 * - **Gun Accumulation** — pick one of three guns (up to four carried, two floating each side).
 * - **Disposal** — the selected gun (right-click cycles) is thrown to the cursor and blows into
 *   shrapnel: more rounds in its magazine, more shrapnel.
 * - **Bullet Builder** — a tactical shotgun sucks in enemy shots for 5s; the next click blasts
 *   them back out as themselves (texture, tint, size and their own tags), at double damage.
 *
 * The slug, shrapnel, rifle shots and blasts are kit-owned and only the owner's sim deals their
 * damage. Barrage and Bullet Builder fire real arena projectiles. Online, casts replay on both
 * machines; `led-pk:<gun>` (a pick), `led-sel:<i>` (the selection) and `led-qx` (an intake closed
 * early) are relayed. Invasion: `api.enemies`.
 */
export class LeadKit implements KitModule {
  readonly id = LEAD_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: LeadColorFn;
  private readonly ncol: LeadColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  /** Short-range shots (shotgun pellets) die after their life. */
  private timed: { p: Projectile; dieAt: number }[] = [];
  private t = 0;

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

  constructor(api: KitArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): LeadColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private focus(owner: Owner, name: 'homecoming' | 'armsdealer' | 'scrapyard'): boolean {
    return this.api.hasFocus(owner, `lead-${name}`);
  }
  private arsenalMax(owner: Owner): number {
    return this.focus(owner, 'armsdealer') ? DEALER_ARSENAL : this.focus(owner, 'scrapyard') ? SCRAP_ARSENAL : ARSENAL_MAX;
  }
  private reloadMs(owner: Owner): number { return this.focus(owner, 'homecoming') ? HOMECOMING_RELOAD_MS : RELOAD_MS; }
  private slugSpeed(owner: Owner): number { return this.focus(owner, 'homecoming') ? HOMECOMING_SPEED : 1; }
  private slugDmg(owner: Owner, base: number): number {
    return base * (this.focus(owner, 'armsdealer') ? DEALER_SLUG : 1) + HOMECOMING_PER_CATCH * this.side(owner).catches;
  }
  private gunMult(owner: Owner): number { return this.focus(owner, 'homecoming') ? HOMECOMING_GUNS : 1; }

  private isLead(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === LEAD_ELEMENT_ID : this.api.npcElementId === LEAD_ELEMENT_ID;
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

  private flare(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof LeadAvatar) av.flare = 1;
  }

  private hurt(owner: Owner, f: Fighter, dmg: number, x: number, y: number): void {
    if (!this.simulates(owner) || !this.alive(f)) return;
    f.takeDamage(dmg, { source: this.fighter(owner), sourceX: x, sourceY: y });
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
    return !s.slug && s.reloadUntil <= this.now;
  }
  intakeOpen(owner: Owner): boolean { return this.side(owner).intakeUntil > this.now; }
  shotgunLoaded(owner: Owner): boolean { return this.side(owner).loadedUntil > 0; }
  restingShards(owner: Owner): number {
    return this.side(owner).shards.filter((s) => s.phase === 'rest' || s.phase === 'burst').length;
  }

  // ── Click: Hand Gun ────────────────────────────────────────────────────────

  /** Click: fire the slug — or, if it's out, recall it (and every resting shard). A loaded Bullet Builder fires first. */
  doHandgun(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    if (s.loadedUntil > 0) { this.blastBuilder(owner, tx, ty); return; }
    if (s.intakeUntil > this.now) return;
    if (this.slugInHand(owner)) { this.fireSlug(owner, tx, ty); return; }
    this.recall(owner);
  }

  private fireSlug(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const from = this.hoverSpot(owner);
    const ang = Math.atan2(ty - from.y, tx - from.x);
    s.slug = {
      x: from.x, y: from.y, vx: Math.cos(ang) * SLUG_SPEED * this.slugSpeed(owner), vy: Math.sin(ang) * SLUG_SPEED * this.slugSpeed(owner),
      phase: 'out', born: this.now, backAt: 0, hit: new Set(), trail: [], landed: false,
    };
    s.flashAt = this.now;
    this.avatar(owner)?.play('punch', ang, 260);
    this.flare(owner);
    this.sfx(owner, 'musket', from.x, 1.5, 0.45);
    this.sfx(owner, 'whoosh', from.x, 1.8, 0.25);
  }

  /** The recast: the slug arcs home, and every shard on the field comes in, past, and back out at the cursor. */
  private recall(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    let any = false;
    if (s.slug && s.slug.phase === 'out' && this.now - s.slug.born >= SLUG_MIN_FLIGHT_MS) {
      s.slug.phase = 'back';
      s.slug.backAt = this.now;
      s.slug.hit.clear();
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

  private updateSlug(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const sl = s.slug;
    if (!sl) return;
    const f = this.fighter(owner);
    const px = sl.x;
    const py = sl.y;
    if (sl.phase === 'back') {
      if (!this.alive(f)) { s.slug = null; return; }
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
      this.hurt(owner, t, this.slugDmg(owner, sl.phase === 'out' ? SLUG_DMG : SLUG_BACK_DMG), sl.x, sl.y);
      this.sfx(owner, 'hit-medium', t.x, 1.4, 0.4);
    }

    if (sl.phase === 'out') {
      if (this.outOfBounds(sl.x, sl.y, 10)) {
        // Gone off the screen: form a new one.
        s.slug = null;
        s.catches = 0;
        s.reloadUntil = this.now + this.reloadMs(owner);
        this.sfx(owner, 'reload', f.x, 0.8, 0.35);
      }
      return;
    }
    if (Math.hypot(f.x - sl.x, f.y - sl.y) < CATCH_R || this.now - sl.backAt > BACK_MAX_MS) {
      if (sl.landed && this.focus(owner, 'homecoming')) s.catches = Math.min(HOMECOMING_CATCHES, s.catches + 1);
      s.slug = null;
      this.sfx(owner, 'clang', f.x, 2, 0.25);
    }
  }

  // ── E: Barrage of Lead ─────────────────────────────────────────────────────

  canBarrage(owner: Owner): boolean { return this.side(owner).arsenal.length > 0; }

  doBarrage(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.arsenal.length) { f.resetCooldown(LEAD_ID.barrage); return; }
    for (const gun of s.arsenal) {
      const ang = Math.atan2(ty - gun.y, tx - gun.x);
      gun.ang = ang;
      switch (gun.type) {
        case 'pistol':
          this.gunShot(owner, gun, ang, PISTOL_DMG, 820, TEX_BULLET);
          break;
        case 'ar':
          this.gunShot(owner, gun, ang, AR_DMG, 900, TEX_BULLET);
          for (let i = 1; i < 3; i++) s.queued.push({ at: this.now + AR_GAP_MS * i, gun, kind: 'ar', tx, ty });
          break;
        case 'rifle':
          this.rifleShot(owner, gun, ang);
          break;
        case 'shotgun':
          for (let i = 0; i < SHOTGUN_PELLETS; i++) {
            const a = ang + (i / (SHOTGUN_PELLETS - 1) - 0.5) * 2 * SHOTGUN_SPREAD + (Math.random() - 0.5) * 0.06;
            this.gunShot(owner, gun, a, SHOTGUN_DMG, 680 + Math.random() * 80, TEX_PELLET, SHOTGUN_LIFE_MS, i > 0);
          }
          this.sfx(owner, 'shotgun', gun.x, 1.1, 0.45);
          break;
        case 'mg':
          for (let i = 0; i < MG_ROUNDS; i++) s.queued.push({ at: this.now + MG_GAP_MS * i, gun, kind: 'mg', tx, ty });
          break;
      }
    }
    this.avatar(owner)?.play('flex', this.aimOf(owner), 420);
    this.flare(owner);
  }

  /** One round out of a floating gun. `quiet` skips the flash and sound (all but the first pellet). */
  private gunShot(
    owner: Owner, gun: Held, ang: number, dmg: number, speed: number, tex: string, life = BULLET_LIFE_MS, quiet = false,
  ): void {
    const m = gunMuzzle(gun.type, gun.x, gun.y, ang, 1);
    const p = new Projectile(this.api.scene, m.x, m.y, tex, dmg * this.gunMult(owner), owner === 'player');
    this.api.projectiles.add(p);
    p.launch(Math.cos(ang) * speed, Math.sin(ang) * speed);
    p.setRotation(ang);
    this.timed.push({ p, dieAt: this.now + life });
    if (quiet) return;
    gun.flashAt = this.now;
    gun.recoil = 1;
    if (gun.type !== 'shotgun') this.sfx(owner, 'musket', m.x, gun.type === 'mg' ? 2.1 : 1.7, gun.type === 'mg' ? 0.18 : 0.3);
  }

  /** The hunting rifle: a hitscan line that stops on the first body. */
  private rifleShot(owner: Owner, gun: Held, ang: number): void {
    const m = gunMuzzle('rifle', gun.x, gun.y, ang, 1);
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    let end = RIFLE_LEN;
    const b = this.api.bounds;
    const tx = dx > 1e-6 ? (b.right - m.x) / dx : dx < -1e-6 ? (b.left - m.x) / dx : Infinity;
    const ty = dy > 1e-6 ? (b.bottom - m.y) / dy : dy < -1e-6 ? (b.top - m.y) / dy : Infinity;
    end = Math.max(0, Math.min(end, tx, ty));
    let victim: Fighter | null = null;
    for (const t of this.targetsOf(owner)) {
      const proj = (t.x - m.x) * dx + (t.y - m.y) * dy;
      if (proj < 0 || proj > end) continue;
      if (Math.abs((t.x - m.x) * dy - (t.y - m.y) * dx) > this.bodyR(t) + 4) continue;
      if (proj < end) { end = proj; victim = t; }
    }
    const x1 = m.x + dx * end;
    const y1 = m.y + dy * end;
    this.side(owner).tracers.push({ x0: m.x, y0: m.y, x1, y1, born: this.now });
    if (victim) {
      this.hurt(owner, victim, RIFLE_DMG * this.gunMult(owner), x1, y1);
      this.sfx(owner, 'hit-heavy', victim.x, 1.2, 0.45);
    }
    gun.flashAt = this.now;
    gun.recoil = 1.4;
    this.sfx(owner, 'air-snipe', m.x, 0.9, 0.45);
  }

  private updateQueued(owner: Owner): void {
    const s = this.side(owner);
    if (!s.queued.length) return;
    const now = this.now;
    const due = s.queued.filter((q) => now >= q.at);
    if (!due.length) return;
    s.queued = s.queued.filter((q) => now < q.at);
    if (!this.alive(this.fighter(owner))) return;
    for (const q of due) {
      const ang = Math.atan2(q.ty - q.gun.y, q.tx - q.gun.x);
      q.gun.ang = ang;
      if (q.kind === 'ar') this.gunShot(owner, q.gun, ang + (Math.random() - 0.5) * 0.05, AR_DMG, 900, TEX_BULLET);
      else this.gunShot(owner, q.gun, ang + (Math.random() - 0.5) * 2 * MG_SPREAD, MG_DMG, 880 + Math.random() * 60, TEX_BULLET);
    }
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
    const offers = [...LEAD_GUN_TYPES].sort(() => Math.random() - 0.5).slice(0, 3);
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
    const back = 22 + rank * 16;
    const wide = 26 + rank * 10;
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
    const cardH = 120;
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
    g.fillRect(0, 92, W, 172);
    this.menuCards.forEach((c, i) => {
      const hot = i === this.menuHover;
      const top = c.y - (hot ? 4 : 0);
      g.fillStyle(0x000000, 0.4);
      g.fillRoundedRect(c.x + 3, top + 4, c.w, c.h, 6);
      g.fillStyle(hot ? 0x2c313a : 0x1a1d22, 0.97);
      g.fillRoundedRect(c.x, top, c.w, c.h, 6);
      g.lineStyle(hot ? 2.5 : 1.5, hot ? 0xdce4ff : 0x5c6578, 1);
      g.strokeRoundedRect(c.x, top, c.w, c.h, 6);
      g.fillStyle(0x8fa8ff, hot ? 0.16 : 0.08);
      g.fillCircle(c.x + c.w / 2, top + 34, 24);
      drawGun(g, this.pcol, c.type, c.x + c.w / 2, top + 34, 0, 1.9, 1, hot ? 1 : 0.4);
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
    const blastR = splashOf(this.fighter(owner), BLAST_R);
    s.blasts.push({ x, y, born: this.now, seed: Math.random() * 6 });
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) <= blastR + this.bodyR(t) * 0.5) this.hurt(owner, t, BLAST_DMG, x, y);
    }
    const n = Math.ceil(LEAD_GUNS[th.type].shrapnel * (this.focus(owner, 'armsdealer') ? DEALER_SHRAPNEL : 1));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const sp = 300 + Math.random() * 200;
      s.shards.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, phase: 'burst', at: this.now,
        until: 0, hit: new Set(), spin: Math.random() * 6, travelled: 0,
      });
    }
    if (this.focus(owner, 'scrapyard') && s.shards.length > SCRAP_MAX) s.shards.splice(0, s.shards.length - SCRAP_MAX);
    this.sfx(owner, 'explosion-medium', x, 1.1, 0.6);
    this.sfx(owner, 'clang', x, 0.7, 0.3);
    this.api.scene.cameras.main.shake(110, 0.004);
  }

  private updateThrown(owner: Owner): void {
    const s = this.side(owner);
    for (let i = s.thrown.length - 1; i >= 0; i--) {
      const th = s.thrown[i];
      if (this.now - th.born < th.dur) continue;
      s.thrown.splice(i, 1);
      this.explode(owner, th);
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
    const recallDmg = scrap ? SCRAP_RECALL_DMG : SHARD_RECALL_DMG;
    for (let i = s.shards.length - 1; i >= 0; i--) {
      const sh = s.shards[i];
      const px = sh.x;
      const py = sh.y;
      let dmg = 0;
      switch (sh.phase) {
        case 'burst': {
          const drag = Math.exp(-3.4 * dt);
          sh.vx *= drag;
          sh.vy *= drag;
          if (Math.hypot(sh.vx, sh.vy) < 30) { sh.phase = 'rest'; sh.vx = 0; sh.vy = 0; sh.until = now + (scrap ? SCRAP_REST_MS : SHARD_REST_MS); sh.hit.clear(); }
          dmg = SHARD_BURST_DMG;
          break;
        }
        case 'rest':
          if (now >= sh.until) { s.shards.splice(i, 1); continue; }
          if (scrap) dmg = SCRAP_STEP_DMG;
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
      for (const t of targets) {
        if (sh.hit.has(t)) continue;
        if (this.segDist(t.x, t.y, px, py, sh.x, sh.y) > this.bodyR(t) + 4) continue;
        sh.hit.add(t);
        this.hurt(owner, t, dmg, sh.x, sh.y);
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

  /** The loaded shotgun goes off: the hoard back out as itself, at double damage, plus a spread of lead. */
  private blastBuilder(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const base = Math.atan2(ty - f.y, tx - f.x);
    const m = gunMuzzle('tactical', f.x, f.y, base, 1.2);
    const n = s.captured.length;
    const spread = Math.min(BUILDER_SPREAD, 0.12 * Math.max(0, n - 1));
    s.captured.forEach((c, i) => {
      const a = base + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread);
      const p = new Projectile(this.api.scene, m.x, m.y, c.key, Math.max(1, Math.round(c.damage * BUILDER_DMG_MULT)), owner === 'player');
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
      this.timed.push({ p, dieAt: this.now + BULLET_LIFE_MS });
    });
    for (let i = 0; i < BUILDER_OWN_PELLETS; i++) {
      const a = base + (i / (BUILDER_OWN_PELLETS - 1) - 0.5) * 0.7 + (Math.random() - 0.5) * 0.05;
      const p = new Projectile(this.api.scene, m.x, m.y, TEX_PELLET, BUILDER_OWN_DMG, owner === 'player');
      this.api.projectiles.add(p);
      p.launch(Math.cos(a) * 760, Math.sin(a) * 760);
      p.setRotation(a);
      this.timed.push({ p, dieAt: this.now + 380 });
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

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    this.sides = { player: makeSide(), npc: makeSide() };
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
    if (this.timed.length || this.playerAvatar || this.npcAvatar || this.menuOpen) return false;
    return !BOTH.some((o) => {
      const s = this.side(o);
      return s.slug || s.shards.length || s.thrown.length || s.queued.length || s.tracers.length || s.blasts.length;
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
      }
      this.updateSlug(owner, dt);
      this.updateArsenal(owner, dt);
      this.updateQueued(owner);
      this.updateThrown(owner);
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
    for (let i = this.timed.length - 1; i >= 0; i--) {
      const tp = this.timed[i];
      if (!tp.p.active || !tp.p.scene) { this.timed.splice(i, 1); continue; }
      if (now >= tp.dieAt) { tp.p.destroy(); this.timed.splice(i, 1); }
    }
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

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      const f = this.fighter(owner);
      const lead = this.isLead(owner) && this.alive(f);

      // Shrapnel lying on the field, and the shrapnel coming home.
      for (const sh of s.shards) {
        const resting = sh.phase === 'rest';
        const fade = resting ? Math.min(1, (sh.until - now) / 600) : 1;
        const recalled = sh.phase !== 'burst' && sh.phase !== 'rest';
        drawShard(resting ? gg : ag, col, sh.x, sh.y, Math.atan2(sh.vy, sh.vx), sh.spin, Math.hypot(sh.vx, sh.vy), recalled, fade);
      }

      for (const bl of s.blasts) drawBlast(ag, col, bl.x, bl.y, splashOf(f, BLAST_R), (now - bl.born) / 450, bl.seed);
      for (const tr of s.tracers) drawTracer(ag, col, tr.x0, tr.y0, tr.x1, tr.y1, (now - tr.born) / 200);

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
        if (s.slug) drawFlyingSlug(ag, col, s.slug.x, s.slug.y, Math.atan2(s.slug.vy, s.slug.vx), s.slug.trail, s.slug.phase === 'back');
        continue;
      }

      // The carried guns, floating behind.
      s.arsenal.forEach((g, i) => {
        const kick = g.recoil * 4;
        const gx = g.x - Math.cos(g.ang) * kick;
        const gy = g.y - Math.sin(g.ang) * kick;
        if (owner === 'player' && i === s.selected && s.arsenal.length > 1) drawSelectRing(ag, col, gx, gy, t);
        drawGun(ag, col, g.type, gx, gy, g.ang, 1, f.alpha, 0.6 + 0.4 * Math.sin(t * 3 + i));
        const fk = (now - g.flashAt) / 90;
        if (fk < 1) {
          const m = gunMuzzle(g.type, gx, gy, g.ang, 1);
          drawMuzzleFlash(ag, col, m.x, m.y, g.ang, fk, g.type === 'rifle' || g.type === 'shotgun' ? 1.5 : 1);
        }
      });

      // Bullet Builder: the tactical shotgun in both hands, its intake open or its load racked.
      const aim = this.aimOf(owner);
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
      }
      const bk = (now - s.flashAt) / 110;

      // The slug over the hand (or reforming there), or out in flight.
      if (s.slug) {
        drawFlyingSlug(ag, col, s.slug.x, s.slug.y, Math.atan2(s.slug.vy, s.slug.vx), s.slug.trail, s.slug.phase === 'back');
      } else if (!(s.intakeUntil > now || s.loadedUntil > 0)) {
        const h = this.hoverSpot(owner);
        const form = s.reloadUntil > now ? 1 - (s.reloadUntil - now) / this.reloadMs(owner) : 1;
        // Homecoming: a spark circling the slug for each trip home.
        for (let i = 0; i < s.catches && !f.forceInvisible; i++) {
          const a = t * 3 + (i / s.catches) * Math.PI * 2;
          ag.fillStyle(col(LD.magicLit), 0.9 * f.alpha);
          ag.fillCircle(h.x + Math.cos(a) * 11, h.y + Math.sin(a) * 7, 2);
        }
        drawHoverSlug(ag, col, h.x, h.y, aim, t, form, f.forceInvisible ? 0 : f.alpha);
      }
      if (bk < 1 && s.loadedUntil === 0 && s.intakeUntil === 0) {
        const h = this.hoverSpot(owner);
        drawMuzzleFlash(ag, col, h.x, h.y, aim, bk, 0.9);
      }
    }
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
      av.setHold(s.intakeUntil > this.now || s.loadedUntil > 0 ? 'spray' : 'gun', ang);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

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
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;

    if (this.menuOpen) {
      this.updateMenu(pointer, leftJust);
      if (this.menuOpen && just(rKey)) this.pickFromMenu(Math.floor(Math.random() * this.menuCards.length));
      return;
    }

    if (leftJust && !this.clickLatched) p.castAbility(LEAD_ID.handgun, ctx());
    if (rightJust) this.cycleSelected('player');
    if (just(eKey) && this.canBarrage('player')) p.castAbility(LEAD_ID.barrage, ctx());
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
      if (s.reloadUntil > time) return 1 - (s.reloadUntil - time) / this.reloadMs('player');
      return null;
    }
    if (abilityId === LEAD_ID.builder && s.intakeUntil > time) return (s.intakeUntil - time) / BUILDER_MS;
    if (abilityId === LEAD_ID.builder && s.loadedUntil > 0) return 1;
    if ((abilityId === LEAD_ID.barrage || abilityId === LEAD_ID.disposal) && !s.arsenal.length) return 0;
    if (abilityId === LEAD_ID.accumulate && s.arsenal.length >= this.arsenalMax('player')) return 0;
    return null;
  }

  /** Online pseudo-casts: anything `led-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('led-')) return false;
    const [head, arg] = id.split(':');
    if (head === 'led-pk' && (LEAD_GUN_TYPES as string[]).includes(arg)) this.addGun('npc', arg as GunType);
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
  //     return arc pierces them a second time (`npcRecallWorth`). Recall too before it leaves the
  //     arena, so it never has to sit through a reload.
  //   Disposal → recast: shrapnel lying on the field is free damage — with enough down, fire the slug
  //     and recall at once; the shrapnel swings through the bot and finishes on the target.
  //   Accumulation → Barrage / Disposal: fill the arsenal first; pick guns for the range it fights at,
  //     throw the gun with the biggest magazine (most shrapnel).
  //   Bullet Builder: open it into a volley of incoming shots, then the loaded click is a point-blank blast.

  /** Is recalling the slug worth it now (it would pierce the target again, or it is about to be lost)? Side-effect free. */
  npcRecallWorth(t: Fighter): boolean {
    const s = this.sides.npc;
    const n = this.api.npc;
    const sl = s.slug;
    if (sl && sl.phase === 'out' && this.now - sl.born >= SLUG_MIN_FLIGHT_MS) {
      const lookahead = 0.12;
      if (this.outOfBounds(sl.x + sl.vx * lookahead, sl.y + sl.vy * lookahead, 0)) return true;
      const passed = (sl.x - n.x) * (t.x - n.x) + (sl.y - n.y) * (t.y - n.y) > (t.x - n.x) ** 2 + (t.y - n.y) ** 2;
      if (passed && this.segDist(t.x, t.y, sl.x, sl.y, n.x, n.y) < this.bodyR(t) + 40) return true;
    }
    if ((sl || s.reloadUntil > this.now) && this.restingShards('npc') >= 5) return true;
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

  private npcPick(offers: GunType[]): GunType {
    const t = this.api.player;
    const n = this.api.npc;
    const close = Math.hypot(t.x - n.x, t.y - n.y) < 240;
    const pref: GunType[] = close ? ['shotgun', 'mg', 'ar', 'pistol', 'rifle'] : ['rifle', 'ar', 'mg', 'pistol', 'shotgun'];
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
      const hasShotgun = s.arsenal.some((g) => g.type === 'shotgun');
      if (this.canBarrage('npc') && b.dist < (hasShotgun ? 280 : 560)) {
        const c = cast(LEAD_ID.barrage);
        if (c) return c;
      }
      // Throw the gun with the most rounds: it bursts into the most shrapnel.
      if (this.canDispose('npc') && b.dist < THROW_RANGE && (s.arsenal.length >= this.arsenalMax('npc') || b.dist < 260)
        && self.getCooldownRatio(LEAD_ID.disposal) >= 1) {
        let best = 0;
        s.arsenal.forEach((g, i) => { if (LEAD_GUNS[g.type].shrapnel > LEAD_GUNS[s.arsenal[best].type].shrapnel) best = i; });
        s.selected = best;
        const c = cast(LEAD_ID.disposal, t.x, t.y);
        if (c) return c;
      }
    }

    // A gunfighter's distance.
    const want = 280;
    if (b.dist < want - 100) {
      const away = Math.atan2(self.y - t.y, self.x - t.x);
      const gx = Phaser.Math.Clamp(self.x + Math.cos(away) * 150, bounds.left + 40, bounds.right - 40);
      const gy = Phaser.Math.Clamp(self.y + Math.sin(away) * 150, bounds.top + 40, bounds.bottom - 40);
      b.moveToward(gx, gy, 10);
    } else if (b.dist > want + 180) {
      b.moveToward(t.x, t.y, want);
    }

    // The slug in hand: fire it at them (shrapnel down, it doubles as the opener for the recall).
    if (this.slugInHand('npc')) return cast(LEAD_ID.handgun);
    return null;
  }
}
