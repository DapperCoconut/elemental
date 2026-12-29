import type { AbilityCharges } from '../../data/AbilityTags';
import Phaser from 'phaser';
import { Fighter, DamageOpts } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  LeatherAvatar, LeatherColorFn,
  drawBrandFire, drawBrandIron, drawBrandMark, drawBullet, drawCrack, drawHorse, drawIgnite, drawLassoFlying,
  drawMuzzle, drawNoose, drawReloadDial, drawRevolver, drawRopeSnap, drawStrand, drawStrap, drawStun, drawTied,
  drawTracer, drawTrample, drawWhip,
} from './LeatherVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const LEATHER_ELEMENT_ID = 'leather';
export const LEATHER_ID = {
  whip: 'leather-whip',
  barrel: 'leather-barrel',
  lasso: 'leather-lasso',
  brand: 'leather-brand',
  steed: 'leather-steed',
};

// ── Leather Whip (Click) ──────────────────────────────────────────────────────
const WHIP_LEN = 175;
const WHIP_SEGS = 14;
/** A click lashes the whip across this arc (either side of the aim) in LASH_MS. */
const LASH_HALF = 1.25;
const LASH_MS = 230;
/** A whip point only hurts while it is moving at least this fast (px/s). */
const LASH_SPEED = 420;
/** The last few points are "the very edge": the crack. */
const CRACK_POINTS = 2;
const WHIP_DMG = 12;
const WHIP_STUN_MS = 100;
const CRACK_DMG = 26;
const CRACK_STUN_MS = 500;
/** One whip hit per target per this long. */
const WHIP_REHIT_MS = 350;
const WHIP_RETRACT_MS = 220;
/** Online: how often the owner tells the other machine where it is dragging the tip. */
const WHIP_RELAY_MS = 70;

// ── Barrel Whip (E) ───────────────────────────────────────────────────────────
const GUN_REACH = 300;
const GUN_OUT_MS = 260;
const GUN_SHOTS = 6;
const GUN_SHOT_MS = 170;
const GUN_BACK_MS = 280;
const BULLET_SPEED = 760;
const BULLET_RANGE = 520;
const BULLET_DMG = 7;
/** Quick reload (branded enemy): the dial's sweep, and the red-hot band to press E in. */
const RELOAD_MS = 1100;
const RELOAD_ZONE: [number, number] = [0.45, 0.62];
const HOT_MS = 600;

// ── Lasso (R) ─────────────────────────────────────────────────────────────────
const LOOP_SPEED = 620;
const LOOP_RANGE = 400;
const LOOP_R = 18;
/** Pixels the lassoed enemy must move for the rope to go fully slack and snap. */
const LOOSEN_PX = 380;
const LASSO_MAX_MS = 8000;
const LASSO_SLOW = 0.5;
const LASSO_VULN = 0.25;
/** Brand + lasso: the rope burns. */
const ROPE_BURN_DPS = 8;
const ROPE_BURN_TICK_MS = 250;
const YANK_MS = 220;
const YANK_FRONT = 50;
const YANK_STUN_MS = 320;

// ── Brand (F) ─────────────────────────────────────────────────────────────────
const BRAND_REACH = 82;
const BRAND_HALF = 0.5;
const BRAND_DMG = 8;
const BRAND_MS = 12000;
const BRAND_VULN = 1.2;
const POKE_MS = 260;
/** Damage a branded enemy must take inside IGNITE_WINDOW_MS for brand fire to catch. */
const IGNITE_DMG = 40;
const IGNITE_WINDOW_MS = 2000;
const BURN_MS = 4000;
const BURN_TICK_MS = 500;
const BURN_TICK_DMG = 7;

// ── Trusty Steed (Q) ──────────────────────────────────────────────────────────
const RIDE_MS = 9000;
const RIDE_SPEED = 1.45;
const RIDE_TURN = 3.0;
/** The horse's trampling hooves: a capsule from REAR to FRONT along its heading. */
const HORSE_FRONT = 36;
const HORSE_REAR = -40;
const HORSE_R = 22;
const TRAMPLE_DMG = 9;
const TRAMPLE_MS = 350;
const STRAND_EVERY_MS = 800;
const STRAND_RANGE = 320;
const STRAND_SPEED = 640;
const STRAND_DMG = 6;
const TIE_MS = 2000;
/** Where a tied enemy is dragged: this far behind the horse's centre. */
const TIE_BACK = 46;
const RIFLE_AMMO = 3;
const RIFLE_RANGE = 720;
const RIFLE_DMG = 30;
const RIFLE_BRANDED_DMG = 75;
const RIFLE_GAP_MS = 450;
const TRACER_MS = 200;

// Focuses
/** Bullwhip: a longer whip that is all edge. */
const BULL_LEN = 230;
const BULL_CRACK_DMG = 36;
const BULL_WHIP_DMG = 6;
const BULL_SHOTS = 4;
/** Gunslinger: the dial comes up every time, and a run of reloads heats the rounds. */
const SLINGER_SHOTS = 8;
const SLINGER_HEAT_DMG = 2;
const SLINGER_HEAT_MAX = 2;
const SLINGER_CRACK_DMG = 14;
/** Wrangler: a long rope that hardly loosens, and a haul that ends on the iron. */
const WRANGLER_RANGE = 540;
const WRANGLER_LOOSEN_PX = 760;
const WRANGLER_CRACK_DMG = 16;

interface Pt { x: number; y: number }

interface Whip {
  out: boolean;
  pts: Pt[];
  prev: Pt[];
  lashStart: number;
  lashAng: number;
  lashR: number;
  lashDir: number;
  /** Still being held (player's button, or the other machine says so): the tip follows `tgt`. */
  held: boolean;
  tgtX: number;
  tgtY: number;
  releasedAt: number;
  lastRelay: number;
  glow: number;
}

interface Gun {
  x: number; y: number; tx: number; ty: number; born: number; shots: number; nextShot: number; rot: number; aim: number;
}
interface Bullet { x: number; y: number; vx: number; vy: number; traveled: number }
interface Loop { x: number; y: number; vx: number; vy: number; traveled: number; rot: number }
interface Lasso { target: Fighter; tight: number; lastX: number; lastY: number; born: number; burnTick: number }
interface Yank { target: Fighter; fromX: number; fromY: number; toX: number; toY: number; born: number }
interface Reload { start: number; failed: boolean; /** Bot: will it hit the band this time? */ botHits: boolean }
interface Ride {
  until: number; born: number; heading: number; strandClock: number; ammo: number; rifleNext: number;
  lastX: number; lastY: number; botShotAt: number;
}
interface Strand { x: number; y: number; vx: number; vy: number; traveled: number }
interface Fx { x: number; y: number; born: number; seed: number; kind: 'crack' | 'snap' | 'crack-big' | 'trample' | 'ignite' }
interface Tracer { x1: number; y1: number; x2: number; y2: number; born: number; branded: boolean }
interface Muzzle { x: number; y: number; ang: number; born: number; big: boolean }

interface Side {
  whip: Whip;
  gun: Gun | null;
  bullets: Bullet[];
  reload: Reload | null;
  /** Gunslinger: reloads landed in a row. */
  heat: number;
  hotUntil: number;
  loop: Loop | null;
  lasso: Lasso | null;
  yank: Yank | null;
  pokes: { ang: number; born: number }[];
  ride: Ride | null;
  strands: Strand[];
  tracers: Tracer[];
  muzzles: Muzzle[];
  fx: Fx[];
  whipHits: Map<Fighter, number>;
}

const makeWhip = (): Whip => ({
  out: false, pts: [], prev: [], lashStart: -1e9, lashAng: 0, lashR: WHIP_LEN, lashDir: 1, held: false,
  tgtX: 0, tgtY: 0, releasedAt: -1e9, lastRelay: 0, glow: 0,
});

const makeSide = (): Side => ({
  whip: makeWhip(), gun: null, bullets: [], reload: null, heat: 0, hotUntil: 0, loop: null, lasso: null, yank: null,
  pokes: [], ride: null, strands: [], tracers: [], muzzles: [], fx: [], whipHits: new Map(),
});

interface Victim {
  by: Owner;
  brandUntil: number;
  burnUntil: number;
  burnTick: number;
  hpLast: number;
  recent: { at: number; d: number }[];
  stunUntil: number;
  tiedUntil: number;
  trampleAt: number;
}

/**
 * Leather — a cowboy in a leather hat, boots and jacket, revolver at his side. See
 * `src/elements/leather.ts` for the five keys.
 *
 * - **Leather Whip** — every click lashes the whip across the aim; hold the button and the tip
 *   follows the cursor, so dragging it across someone lashes them too. The whip hurts only where
 *   it is moving fast; the last stretch of it is the crack (bonus damage, a long stun).
 * - **Barrel Whip** — the revolver on a strand of leather flies out, spins and fires six rounds at
 *   the nearest enemy, then comes home. With an enemy branded, a reload dial follows: press E in
 *   the red-hot band and the cooldown resets — as many times in a row as you can hit it.
 * - **Lasso** — catches an enemy: slowed and taking more damage, both weaker the further they
 *   drag the rope, until it snaps. Recast to haul them right in front of you.
 * - **Brand** — a short poke that brands for 12s: more damage from everything, rope burn under a
 *   lasso, quick reloads for the Barrel Whip, and a strong fire once they take a lot at once.
 * - **Trusty Steed** — a leather horse that skates after the cursor, trampling whoever it runs
 *   over and throwing strands that tie enemies behind it (where the hind hooves are). The rider
 *   carries a hunting rifle with three hitscan rounds, much stronger on the branded.
 *
 * Online the owner's sim decides every hit; a body is only ever moved by the sim that owns it
 * (the victim's own machine moves them on a yank or a tie). What the other machine cannot derive
 * travels as `lth-*` pseudo-casts (see `replayNet`). Invasion: works on husks through
 * `Fighter.leatherSlowMult` / `leatherIncomingMult` and `earthStunnedUntil`.
 */
export class LeatherKit implements KitModule {
  readonly id = LEATHER_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: LeatherColorFn;
  private readonly ncol: LeatherColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private horseGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private victims = new Map<Fighter, Victim>();
  private marked = new Set<Fighter>();
  private ptrWas = false;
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
  private col(owner: Owner): LeatherColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private mirrorX(x: number): number { return this.api.width - x; }

  private focus(owner: Owner, name: 'bullwhip' | 'gunslinger' | 'wrangler'): boolean {
    return this.api.hasFocus(owner, `leather-${name}`);
  }
  private whipLen(owner: Owner): number { return this.focus(owner, 'bullwhip') ? BULL_LEN : WHIP_LEN; }
  private crackDmg(owner: Owner): number {
    if (this.focus(owner, 'bullwhip')) return BULL_CRACK_DMG;
    return this.focus(owner, 'gunslinger') ? SLINGER_CRACK_DMG : this.focus(owner, 'wrangler') ? WRANGLER_CRACK_DMG : CRACK_DMG;
  }
  private gunShots(owner: Owner): number {
    return this.focus(owner, 'gunslinger') ? SLINGER_SHOTS : this.focus(owner, 'bullwhip') ? BULL_SHOTS : GUN_SHOTS;
  }
  private bulletDmg(owner: Owner): number { return BULLET_DMG + SLINGER_HEAT_DMG * this.side(owner).heat; }
  private loopRange(owner: Owner): number { return this.focus(owner, 'wrangler') ? WRANGLER_RANGE : LOOP_RANGE; }

  private isLeather(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === LEATHER_ELEMENT_ID : this.api.npcElementId === LEATHER_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  /** Whether this sim may move this body (someone else's replica is their machine's to move). */
  private owns(f: Fighter): boolean { return !f.netGhost; }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private nearestTarget(owner: Owner, x: number, y: number, within = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bestD = within;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bestD) { bestD = d; best = t; }
    }
    return best;
  }

  /** Something the other machine has to be told (we are the owner, and there is another machine). */
  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  /** Every Leather hit goes through here — and only on the sim that decides it. */
  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: f, sourceX: f.x, sourceY: f.y, ...opts });
  }

  private victim(f: Fighter, by: Owner): Victim {
    let v = this.victims.get(f);
    if (!v) {
      v = { by, brandUntil: 0, burnUntil: 0, burnTick: 0, hpLast: f.hp, recent: [], stunUntil: 0, tiedUntil: 0, trampleAt: 0 };
      this.victims.set(f, v);
    }
    v.by = by;
    return v;
  }

  isBranded(f: Fighter | null | undefined): boolean {
    if (!f) return false;
    const v = this.victims.get(f);
    return !!v && this.now < v.brandUntil;
  }

  /** Stun on this sim (a replica's own machine stuns it there, told by `lth-st`). */
  private stun(owner: Owner, f: Fighter, ms: number): void {
    if (ms <= 0 || !this.alive(f)) return;
    const v = this.victim(f, owner);
    v.stunUntil = Math.max(v.stunUntil, this.now + ms);
    if (f.netGhost) {
      if (f === this.api.npc) this.relay(owner, `lth-st:${Math.round(ms)}`);
      return;
    }
    f.applyDisarm(ms);
    f.stunnedUntil = Math.max(f.stunnedUntil, Date.now() + ms);
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
  }

  /** Hold a body still for `ms` while we move it ourselves. */
  private hold(f: Fighter, ms: number): void {
    if (f.netGhost) return;
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
  }

  private place(f: Fighter, x: number, y: number): void {
    if (f.netGhost) return;
    const p = this.clampToArena(x, y);
    f.setPosition(p.x, p.y);
  }

  private clampToArena(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return Math.atan2(p.worldY - f.y, p.worldX - f.x);
    }
    const t = this.nearestTarget(owner, f.x, f.y) ?? (owner === 'npc' ? this.api.player : null);
    return t ? Math.atan2(t.y - f.y, t.x - f.x) : f.facingAngle;
  }

  private handOf(owner: Owner): Pt {
    const f = this.fighter(owner);
    const av = this.avatar(owner);
    if (av) return av.castHand();
    const a = this.aimOf(owner);
    return { x: f.x + Math.cos(a) * 16, y: f.y + Math.sin(a) * 16 };
  }

  private addFx(owner: Owner, kind: Fx['kind'], x: number, y: number): void {
    this.side(owner).fx.push({ x, y, born: this.now, seed: Math.random() * 10, kind });
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: lash across the aim. While the button stays down, the tip then follows the cursor. */
  doWhip(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const w = this.side(owner).whip;
    const d = Math.hypot(tx - f.x, ty - f.y);
    if (!w.out) {
      const h = this.handOf(owner);
      w.pts = Array.from({ length: WHIP_SEGS + 1 }, () => ({ x: h.x, y: h.y }));
      w.prev = w.pts.map((p) => ({ ...p }));
    }
    w.out = true;
    w.lashStart = this.now;
    w.lashAng = Math.atan2(ty - f.y, tx - f.x);
    w.lashR = Phaser.Math.Clamp(d, 90, this.whipLen(owner));
    w.lashDir = -w.lashDir;
    w.tgtX = tx;
    w.tgtY = ty;
    w.held = owner === 'player' && this.simulates('player') && this.api.pointer.leftButtonDown();
    this.avatar(owner)?.play('sweep', w.lashAng);
    this.sfx(owner, 'whip', f.x, 1.1, 0.55);
  }

  /** E: the revolver on a strap flies out, spins and fires six rounds, then comes home. */
  doBarrel(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const d = Math.hypot(tx - f.x, ty - f.y);
    const k = d > GUN_REACH ? GUN_REACH / d : 1;
    const p = this.clampToArena(f.x + (tx - f.x) * k, f.y + (ty - f.y) * k);
    const h = this.handOf(owner);
    s.reload = null;
    s.gun = { x: h.x, y: h.y, tx: p.x, ty: p.y, born: this.now, shots: 0, nextShot: this.now + GUN_OUT_MS + 40, rot: 0, aim: 0 };
    this.avatar(owner)?.play('punch', Math.atan2(p.y - f.y, p.x - f.x));
    this.sfx(owner, 'whip', f.x, 0.8, 0.45);
  }

  /** R: throw the loop. */
  doLasso(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const h = this.handOf(owner);
    s.lasso = null;
    s.loop = { x: h.x, y: h.y, vx: Math.cos(ang) * LOOP_SPEED, vy: Math.sin(ang) * LOOP_SPEED, traveled: 0, rot: 0 };
    this.avatar(owner)?.play('punch', ang);
    this.sfx(owner, 'whoosh', f.x, 0.8, 0.45);
  }

  /** R again: haul whoever is lassoed right in front of us. */
  yank(owner: Owner): boolean {
    const s = this.side(owner);
    const l = s.lasso;
    if (!l) return false;
    const f = this.fighter(owner);
    const t = l.target;
    s.lasso = null;
    if (!this.alive(t)) return false;
    const ang = Math.atan2(t.y - f.y, t.x - f.x);
    const to = this.clampToArena(f.x + Math.cos(ang) * YANK_FRONT, f.y + Math.sin(ang) * YANK_FRONT);
    s.yank = { target: t, fromX: t.x, fromY: t.y, toX: to.x, toY: to.y, born: this.now };
    if (this.owns(t)) this.stun(owner, t, YANK_STUN_MS);
    this.avatar(owner)?.play('dash', ang);
    this.sfx(owner, 'grapple', f.x, 1, 0.6);
    this.relay(owner, 'lth-yk');
    return true;
  }

  /** F: poke the branding iron forward. */
  doBrand(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.pokes.push({ ang, born: this.now });
    this.avatar(owner)?.play('punch', ang);
    this.sfx(owner, 'sizzle', f.x, 1.1, 0.5);
    if (!this.simulates(owner)) return; // whether it landed arrives as `lth-br`
    for (const t of this.targetsOf(owner)) {
      if (!this.inCone(t.x, t.y, f.x, f.y, ang, BRAND_REACH, BRAND_HALF, this.bodyR(t))) continue;
      this.hit(owner, t, BRAND_DMG);
      this.brand(owner, t);
    }
  }

  private brand(owner: Owner, t: Fighter): void {
    const v = this.victim(t, owner);
    v.brandUntil = this.now + BRAND_MS;
    v.hpLast = t.hp;
    v.recent = [];
    this.addFx(owner, 'ignite', t.x, t.y);
    this.sfx(owner, 'sizzle', t.x, 0.8, 0.7);
    if (t === this.api.npc) this.relay(owner, 'lth-br');
  }

  /** Q: mount up. */
  doSteed(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const now = this.now;
    s.ride = {
      until: now + RIDE_MS, born: now, heading: Math.atan2(ty - f.y, tx - f.x), strandClock: 0, ammo: RIFLE_AMMO,
      rifleNext: now + 250, lastX: f.x, lastY: f.y, botShotAt: now,
    };
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'beast-transform', f.x, 1.3, 0.6);
  }

  /** The rifle: a hitscan round along `ang`. */
  fireRifle(owner: Owner, ang: number): void {
    const s = this.side(owner);
    const r = s.ride;
    if (!r || r.ammo <= 0) return;
    const f = this.fighter(owner);
    r.ammo--;
    r.rifleNext = this.now + RIFLE_GAP_MS;
    const x1 = f.x + Math.cos(ang) * 46;
    const y1 = f.y + 2 + Math.sin(ang) * 46;
    let best: Fighter | null = null;
    let bestK = RIFLE_RANGE;
    for (const t of this.targetsOf(owner)) {
      const dx = t.x - f.x;
      const dy = t.y - f.y;
      const along = dx * Math.cos(ang) + dy * Math.sin(ang);
      if (along < 0 || along > RIFLE_RANGE) continue;
      const off = Math.abs(-dx * Math.sin(ang) + dy * Math.cos(ang));
      if (off > this.bodyR(t) + 5) continue;
      if (along < bestK) { bestK = along; best = t; }
    }
    const branded = this.isBranded(best);
    s.tracers.push({ x1, y1, x2: f.x + Math.cos(ang) * bestK, y2: f.y + Math.sin(ang) * bestK, born: this.now, branded });
    s.muzzles.push({ x: x1, y: y1, ang, born: this.now, big: true });
    const av = this.avatar(owner);
    if (av instanceof LeatherAvatar) av.recoil = 1;
    this.sfx(owner, 'musket', f.x, 0.85, 0.8);
    if (best) {
      this.hit(owner, best, branded ? RIFLE_BRANDED_DMG : RIFLE_DMG);
      this.addFx(owner, branded ? 'crack-big' : 'crack', best.x, best.y);
    }
    this.relay(owner, `lth-rf:${ang.toFixed(3)}`);
  }

  /** E in the red-hot band: the cooldown resets. Outside it: that reload is fumbled. */
  private tryQuickReload(owner: Owner): void {
    const s = this.side(owner);
    const r = s.reload;
    if (!r || r.failed) return;
    const k = (this.now - r.start) / RELOAD_MS;
    if (k >= RELOAD_ZONE[0] && k <= RELOAD_ZONE[1]) {
      s.reload = null;
      if (this.focus(owner, 'gunslinger')) s.heat = Math.min(SLINGER_HEAT_MAX, s.heat + 1);
      s.hotUntil = this.now + HOT_MS;
      this.fighter(owner).resetCooldown(LEATHER_ID.barrel);
      this.sfx(owner, 'reload', this.fighter(owner).x, 1.2, 0.7);
      this.sfx(owner, 'sizzle', this.fighter(owner).x, 1.4, 0.4);
    } else {
      r.failed = true;
      s.heat = 0;
      this.sfx(owner, 'ui-denied', this.fighter(owner).x, 1, 0.4);
    }
  }

  /** In the cone from (x, y) along `ang`, `len` long and `half` radians either side. */
  private inCone(px: number, py: number, x: number, y: number, ang: number, len: number, half: number, pad = 0): boolean {
    const d = Math.hypot(px - x, py - y);
    if (d > len + pad) return false;
    if (d < pad) return true;
    return Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(py - y, px - x) - ang)) <= half + Math.asin(Math.min(1, pad / Math.max(d, 1)));
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.marked) {
      f.leatherSlowMult = 1;
      f.leatherIncomingMult = 1;
    }
    this.marked.clear();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.victims.clear();
    this.ptrWas = false;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    for (const g of [this.groundGfx, this.horseGfx, this.airGfx]) g?.destroy();
    this.groundGfx = this.horseGfx = this.airGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.horseGfx) this.horseGfx = scene.add.graphics().setDepth(4.7);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new LeatherAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isLeather('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isLeather('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isLeather('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isLeather('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isLeather('player') || this.isLeather('npc')) return false;
    if (this.victims.size || this.marked.size || this.playerAvatar || this.npcAvatar) return false;
    return !BOTH.some((o) => {
      const s = this.side(o);
      return s.whip.out || s.gun || s.bullets.length || s.loop || s.lasso || s.yank || s.ride || s.strands.length || s.fx.length;
    });
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx || this.horseGfx || this.airGfx) {
        for (const g of [this.groundGfx, this.horseGfx, this.airGfx]) g?.destroy();
        this.groundGfx = this.horseGfx = this.airGfx = null;
      }
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();

    for (const owner of BOTH) {
      const live = this.isLeather(owner) && this.alive(this.fighter(owner));
      if (!live) this.dropSide(owner);
      this.tickWhip(owner, dt);
      this.tickGun(owner, dt);
      this.tickBullets(owner, dt);
      this.tickReload(owner);
      this.tickLoop(owner, dt);
      this.tickLasso(owner);
      this.tickYank(owner);
      this.tickRide(owner, dt);
      this.tickStrands(owner, dt);
      this.tickEffects(owner);
    }
    this.tickVictims();
    this.draw();
    this.updateAvatars(delta);
  }

  /** The Leather on this side is gone (dead, or not Leather any more): everything they held goes. */
  private dropSide(owner: Owner): void {
    const s = this.side(owner);
    s.whip.out = false;
    s.gun = null;
    s.reload = null;
    s.loop = null;
    s.lasso = null;
    s.yank = null;
    s.ride = null;
  }

  private tickWhip(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const w = s.whip;
    if (!w.out) return;
    const f = this.fighter(owner);
    const now = this.now;
    const root = this.handOf(owner);

    // The player's own drag: follow the cursor while the button is down.
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      const down = p.leftButtonDown() && !s.ride?.ammo;
      if (w.held && !down) {
        w.held = false;
        w.releasedAt = now;
        this.relay('player', 'lth-w0');
      }
      if (w.held) {
        w.tgtX = p.worldX;
        w.tgtY = p.worldY;
        if (now - w.lastRelay > WHIP_RELAY_MS && now - w.lashStart > LASH_MS) {
          w.lastRelay = now;
          this.relay('player', `lth-w:${Math.round(w.tgtX)}:${Math.round(w.tgtY)}`);
        }
      }
    }

    const lashK = (now - w.lashStart) / LASH_MS;
    let tx: number;
    let ty: number;
    const len = this.whipLen(owner);
    const seg = len / WHIP_SEGS;
    if (lashK < 1) {
      const e = Phaser.Math.Easing.Sine.InOut(Phaser.Math.Clamp(lashK, 0, 1));
      const a = w.lashAng + w.lashDir * LASH_HALF * (2 * e - 1);
      tx = root.x + Math.cos(a) * w.lashR;
      ty = root.y + Math.sin(a) * w.lashR;
    } else if (w.held) {
      tx = w.tgtX;
      ty = w.tgtY;
    } else {
      if (w.releasedAt < w.lashStart + LASH_MS) w.releasedAt = w.lashStart + LASH_MS;
      const k = (now - w.releasedAt) / WHIP_RETRACT_MS;
      if (k >= 1) { w.out = false; return; }
      const a = this.aimOf(owner);
      const reach = len * (1 - k) + 8;
      tx = root.x + Math.cos(a) * reach * 0.5;
      ty = root.y + Math.sin(a) * reach * 0.5 + 10 * k;
    }
    // The tip never goes further than the whip is long.
    const dx = tx - root.x;
    const dy = ty - root.y;
    const d = Math.hypot(dx, dy);
    if (d > len) { tx = root.x + (dx / d) * len; ty = root.y + (dy / d) * len; }

    // FABRIK: tip to the target, then root back to the hand.
    for (let i = 0; i < w.pts.length; i++) { w.prev[i].x = w.pts[i].x; w.prev[i].y = w.pts[i].y; }
    const n = w.pts.length - 1;
    const tip = w.pts[n];
    const follow = lashK < 1 ? 1 : Math.min(1, dt * 30);
    tip.x += (tx - tip.x) * follow;
    tip.y += (ty - tip.y) * follow;
    for (let i = n - 1; i >= 0; i--) this.constrain(w.pts[i], w.pts[i + 1], seg);
    w.pts[0].x = root.x;
    w.pts[0].y = root.y;
    for (let i = 1; i <= n; i++) this.constrain(w.pts[i], w.pts[i - 1], seg);
    w.glow = Math.max(0, w.glow - dt * 5);

    // Hits: any part of the whip moving fast enough across an enemy.
    if (!this.simulates(owner) || dt <= 0) return;
    for (const t of this.targetsOf(owner)) {
      const last = s.whipHits.get(t) ?? -1e9;
      if (now - last < WHIP_REHIT_MS) continue;
      const r = this.bodyR(t) + 6;
      let touched = false;
      let crack = false;
      for (let i = 2; i <= n; i++) {
        const p = w.pts[i];
        if (Math.hypot(p.x - t.x, p.y - t.y) > r) continue;
        const sp = Math.hypot(p.x - w.prev[i].x, p.y - w.prev[i].y) / dt;
        if (sp < LASH_SPEED) continue;
        touched = true;
        if (i > n - CRACK_POINTS) crack = true;
      }
      if (!touched) continue;
      s.whipHits.set(t, now);
      this.hit(owner, t, crack ? this.crackDmg(owner) : this.focus(owner, 'bullwhip') ? BULL_WHIP_DMG : WHIP_DMG);
      this.stun(owner, t, crack ? CRACK_STUN_MS : WHIP_STUN_MS);
      this.addFx(owner, crack ? 'crack-big' : 'crack', crack ? w.pts[n].x : t.x, crack ? w.pts[n].y : t.y);
      if (crack) {
        w.glow = 1;
        this.sfx(owner, 'snap-back', t.x, 1.6, 0.9);
        this.relay(owner, `lth-cr:${Math.round(w.pts[n].x)}:${Math.round(w.pts[n].y)}`);
      } else {
        this.sfx(owner, 'hit-light', t.x, 1.1, 0.5);
      }
    }
  }

  /** Keep `p` exactly one segment from `anchor`, along the line between them. */
  private constrain(p: Pt, anchor: Pt, seg: number): void {
    const dx = p.x - anchor.x;
    const dy = p.y - anchor.y;
    const d = Math.hypot(dx, dy) || 0.0001;
    if (d <= seg) return; // slack rope may bunch up
    p.x = anchor.x + (dx / d) * seg;
    p.y = anchor.y + (dy / d) * seg;
  }

  private tickGun(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const g = s.gun;
    if (!g) return;
    const now = this.now;
    const age = now - g.born;
    const spinEnd = GUN_OUT_MS + 40 + this.gunShots(owner) * GUN_SHOT_MS;
    const h = this.handOf(owner);
    g.rot += dt * 16;
    if (age < GUN_OUT_MS) {
      const k = Phaser.Math.Easing.Quadratic.Out(age / GUN_OUT_MS);
      g.x = h.x + (g.tx - h.x) * k;
      g.y = h.y + (g.ty - h.y) * k;
      return;
    }
    if (age < spinEnd) {
      g.x = g.tx + Math.cos(g.rot * 0.5) * 3;
      g.y = g.ty + Math.sin(g.rot * 0.5) * 3;
      if (now >= g.nextShot && g.shots < this.gunShots(owner)) {
        g.shots++;
        g.nextShot += GUN_SHOT_MS;
        const t = this.nearestTarget(owner, g.x, g.y);
        const aim = t ? Math.atan2(t.y - g.y, t.x - g.x) : g.rot;
        g.aim = aim;
        s.bullets.push({ x: g.x, y: g.y, vx: Math.cos(aim) * BULLET_SPEED, vy: Math.sin(aim) * BULLET_SPEED, traveled: 0 });
        s.muzzles.push({ x: g.x + Math.cos(aim) * 14, y: g.y + Math.sin(aim) * 14, ang: aim, born: now, big: false });
        this.sfx(owner, 'musket', g.x, 1.5, 0.45);
      }
      return;
    }
    const k = (age - spinEnd) / GUN_BACK_MS;
    if (k < 1) {
      const e = Phaser.Math.Easing.Quadratic.In(k);
      g.x = g.tx + (h.x - g.tx) * e;
      g.y = g.ty + (h.y - g.ty) * e;
      return;
    }
    // Home. With anyone branded, the reload dial comes up.
    s.gun = null;
    if (this.simulates(owner) && (this.focus(owner, 'gunslinger') || this.targetsOf(owner).some((t) => this.isBranded(t)))) {
      const lvl = this.api.npcLevel;
      s.reload = { start: now, failed: false, botHits: Math.random() < 0.3 + 0.15 * lvl };
      this.sfx(owner, 'clock-tick', this.fighter(owner).x, 1.2, 0.4);
    }
  }

  private tickBullets(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const b = this.api.bounds;
    for (let i = s.bullets.length - 1; i >= 0; i--) {
      const u = s.bullets[i];
      u.x += u.vx * dt;
      u.y += u.vy * dt;
      u.traveled += BULLET_SPEED * dt;
      let done = u.traveled >= BULLET_RANGE || u.x < b.left || u.x > b.right || u.y < b.top || u.y > b.bottom;
      if (!done) {
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - u.x, t.y - u.y) > this.bodyR(t) + 3) continue;
          this.hit(owner, t, this.bulletDmg(owner));
          this.addFx(owner, 'crack', u.x, u.y);
          done = true;
          break;
        }
      }
      if (done) s.bullets.splice(i, 1);
    }
  }

  private tickReload(owner: Owner): void {
    const s = this.side(owner);
    const r = s.reload;
    if (!r) return;
    const k = (this.now - r.start) / RELOAD_MS;
    if (k >= 1) { s.reload = null; s.heat = 0; return; }
    // The bot's hand: it either catches the band in the middle or lets it go by.
    if (owner === 'npc' && this.simulates('npc') && r.botHits && k >= (RELOAD_ZONE[0] + RELOAD_ZONE[1]) / 2) {
      this.tryQuickReload('npc');
    }
  }

  private tickLoop(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const l = s.loop;
    if (!l) return;
    l.x += l.vx * dt;
    l.y += l.vy * dt;
    l.traveled += LOOP_SPEED * dt;
    l.rot += dt * 10;
    const b = this.api.bounds;
    if (l.traveled >= this.loopRange(owner) || l.x < b.left || l.x > b.right || l.y < b.top || l.y > b.bottom) { s.loop = null; return; }
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - l.x, t.y - l.y) > LOOP_R + this.bodyR(t)) continue;
      s.loop = null;
      if (!this.simulates(owner)) return; // the owner says whether it caught (`lth-lc`)
      this.catchLasso(owner, t);
      if (t === this.api.npc) this.relay(owner, 'lth-lc');
      return;
    }
  }

  private catchLasso(owner: Owner, t: Fighter): void {
    const s = this.side(owner);
    s.loop = null;
    s.lasso = { target: t, tight: 1, lastX: t.x, lastY: t.y, born: this.now, burnTick: 0 };
    this.victim(t, owner);
    this.sfx(owner, 'grapple', t.x, 1.2, 0.6);
  }

  private tickLasso(owner: Owner): void {
    const s = this.side(owner);
    const l = s.lasso;
    if (!l) return;
    const t = l.target;
    if (!this.alive(t) || this.now - l.born > LASSO_MAX_MS) { this.snapLasso(owner); return; }
    // The rope loosens as they move against it.
    const moved = Math.hypot(t.x - l.lastX, t.y - l.lastY);
    l.lastX = t.x;
    l.lastY = t.y;
    l.tight -= Math.min(moved, 20) / (this.focus(owner, 'wrangler') ? WRANGLER_LOOSEN_PX : LOOSEN_PX);
    if (l.tight <= 0) {
      if (this.simulates(owner)) { this.snapLasso(owner); return; }
      l.tight = 0.02; // the owner says when (`lth-ls`)
    }
    // Rope burn on a branded target.
    if (this.simulates(owner) && this.isBranded(t)) {
      l.burnTick += this.api.scene.game.loop.delta;
      while (l.burnTick >= ROPE_BURN_TICK_MS) {
        l.burnTick -= ROPE_BURN_TICK_MS;
        this.hit(owner, t, ROPE_BURN_DPS * (ROPE_BURN_TICK_MS / 1000), { dot: true });
      }
    }
  }

  private snapLasso(owner: Owner): void {
    const s = this.side(owner);
    const l = s.lasso;
    if (!l) return;
    s.lasso = null;
    this.addFx(owner, 'snap', l.target.x, l.target.y);
    this.sfx(owner, 'snap-back', l.target.x, 0.9, 0.5);
    this.relay(owner, 'lth-ls');
  }

  private tickYank(owner: Owner): void {
    const s = this.side(owner);
    const y = s.yank;
    if (!y) return;
    const k = (this.now - y.born) / YANK_MS;
    const t = y.target;
    if (!this.alive(t) || k >= 1) {
      if (this.alive(t)) {
        this.place(t, y.toX, y.toY);
        if (this.focus(owner, 'wrangler') && this.simulates(owner)) this.brand(owner, t);
      }
      s.yank = null;
      return;
    }
    const e = Phaser.Math.Easing.Quadratic.In(k);
    this.hold(t, 60);
    this.place(t, y.fromX + (y.toX - y.fromX) * e, y.fromY + (y.toY - y.fromY) * e);
  }

  private tickRide(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const r = s.ride;
    if (!r) return;
    const f = this.fighter(owner);
    const now = this.now;
    if (now >= r.until) { s.ride = null; this.sfx(owner, 'land', f.x, 0.8, 0.5); return; }

    // Steering: the player's cursor, the bot's target; a replica reads its heading off its motion.
    if (this.simulates(owner)) {
      let aimX: number;
      let aimY: number;
      if (owner === 'player') {
        aimX = this.api.pointer.worldX;
        aimY = this.api.pointer.worldY;
      } else {
        const t = this.nearestTarget('npc', f.x, f.y) ?? this.api.player;
        // Run them down: aim a little past them so the horse goes through, not round.
        const a = Math.atan2(t.y - f.y, t.x - f.x);
        aimX = t.x + Math.cos(a) * 60;
        aimY = t.y + Math.sin(a) * 60;
      }
      const want = Math.atan2(aimY - f.y, aimX - f.x);
      const diff = Phaser.Math.Angle.Wrap(want - r.heading);
      r.heading += Phaser.Math.Clamp(diff, -RIDE_TURN * dt, RIDE_TURN * dt);
      if (owner === 'npc') {
        // The bot is locked while it rides (`locksNpc`); the kit drives its body and its rifle.
        const body = f.body as Phaser.Physics.Arcade.Body | null;
        const sp = f.speed * RIDE_SPEED;
        body?.setVelocity(Math.cos(r.heading) * sp, Math.sin(r.heading) * sp);
        this.botRifle(r);
      }
    } else {
      const dx = f.x - r.lastX;
      const dy = f.y - r.lastY;
      if (Math.hypot(dx, dy) > 0.6) r.heading = Math.atan2(dy, dx);
    }
    r.lastX = f.x;
    r.lastY = f.y;

    // Trample: the hooves, front to back.
    if (this.simulates(owner)) {
      const ax = f.x + Math.cos(r.heading) * HORSE_REAR;
      const ay = f.y + Math.sin(r.heading) * HORSE_REAR;
      const bx = f.x + Math.cos(r.heading) * HORSE_FRONT;
      const by = f.y + Math.sin(r.heading) * HORSE_FRONT;
      for (const t of this.targetsOf(owner)) {
        if (Phaser.Math.Distance.Between(t.x, t.y, ...this.closestOnSeg(t.x, t.y, ax, ay, bx, by)) > HORSE_R + this.bodyR(t)) continue;
        const v = this.victim(t, owner);
        if (now - v.trampleAt < TRAMPLE_MS) continue;
        v.trampleAt = now;
        this.hit(owner, t, TRAMPLE_DMG);
        this.addFx(owner, 'trample', t.x, t.y + 6);
        this.sfx(owner, 'stone-slam', t.x, 1.6, 0.35);
      }
      // Strands of leather fly off at whoever is near and not tied yet.
      r.strandClock += dt * 1000;
      if (r.strandClock >= STRAND_EVERY_MS) {
        r.strandClock -= STRAND_EVERY_MS;
        let pick: Fighter | null = null;
        let pickD = STRAND_RANGE;
        for (const t of this.targetsOf(owner)) {
          const v = this.victims.get(t);
          if (v && now < v.tiedUntil) continue;
          const d = Math.hypot(t.x - f.x, t.y - f.y);
          if (d < pickD) { pickD = d; pick = t; }
        }
        if (pick) {
          const a = Math.atan2(pick.y - f.y, pick.x - f.x);
          s.strands.push({ x: f.x, y: f.y, vx: Math.cos(a) * STRAND_SPEED, vy: Math.sin(a) * STRAND_SPEED, traveled: 0 });
          this.sfx(owner, 'whip', f.x, 1.5, 0.35);
          this.relay(owner, `lth-sd:${a.toFixed(3)}`);
        }
      }
    }
  }

  /** The bot's rifle while it rides: line up and squeeze off a round, branded targets first. */
  private botRifle(r: Ride): void {
    if (r.ammo <= 0 || this.now < r.rifleNext) return;
    const n = this.api.npc;
    const t = this.nearestTarget('npc', n.x, n.y, RIFLE_RANGE * 0.9);
    if (!t) return;
    // Reaction: slower hands at lower levels; wait for a brand if one is coming.
    const lvl = this.api.npcLevel;
    if (this.now - r.botShotAt < 900 - lvl * 120) return;
    if (!this.isBranded(t) && this.now < r.until - 3000 && Math.random() < 0.5) return;
    r.botShotAt = this.now;
    const err = (Math.random() - 0.5) * 0.12 * (4 - lvl) * 0.5;
    this.fireRifle('npc', Math.atan2(t.y - n.y, t.x - n.x) + err);
  }

  private closestOnSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): [number, number] {
    const dx = bx - ax;
    const dy = by - ay;
    const L = dx * dx + dy * dy || 1;
    const k = Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / L, 0, 1);
    return [ax + dx * k, ay + dy * k];
  }

  private tickStrands(owner: Owner, dt: number): void {
    const s = this.side(owner);
    for (let i = s.strands.length - 1; i >= 0; i--) {
      const st = s.strands[i];
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      st.traveled += STRAND_SPEED * dt;
      let done = st.traveled >= STRAND_RANGE + 40;
      if (!done) {
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - st.x, t.y - st.y) > this.bodyR(t) + 6) continue;
          done = true;
          if (!this.simulates(owner)) break; // the owner says (`lth-tie`)
          this.hit(owner, t, STRAND_DMG);
          this.tie(owner, t);
          if (t === this.api.npc) this.relay(owner, 'lth-tie');
          break;
        }
      }
      if (done) s.strands.splice(i, 1);
    }
  }

  private tie(owner: Owner, t: Fighter): void {
    const v = this.victim(t, owner);
    v.tiedUntil = this.now + TIE_MS;
    this.sfx(owner, 'grapple', t.x, 1.4, 0.45);
  }

  private tickEffects(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.pokes = s.pokes.filter((p) => now - p.born < POKE_MS);
    s.fx = s.fx.filter((e) => now - e.born < 420);
    s.tracers = s.tracers.filter((e) => now - e.born < TRACER_MS);
    s.muzzles = s.muzzles.filter((e) => now - e.born < 140);
    for (const [f, at] of s.whipHits) if (now - at > 2000 || !this.alive(f)) s.whipHits.delete(f);
  }

  /** Brand, brand fire, ties, stuns, and the lasso's slow and vulnerability, on whoever has them. */
  private tickVictims(): void {
    const now = this.now;
    const touched = new Set<Fighter>();
    const dtMs = this.api.scene.game.loop.delta;
    for (const [f, v] of this.victims) {
      if (!this.alive(f)) { this.victims.delete(f); continue; }
      const branded = now < v.brandUntil;
      const sim = this.simulates(v.by);

      // Brand fire: catches when a branded enemy takes a lot in a short while.
      if (branded && sim) {
        const drop = Math.max(0, v.hpLast - f.hp);
        if (drop > 0 && now >= v.burnUntil) v.recent.push({ at: now, d: drop });
        v.recent = v.recent.filter((r) => now - r.at <= IGNITE_WINDOW_MS);
        if (now >= v.burnUntil && v.recent.reduce((a, r) => a + r.d, 0) >= IGNITE_DMG) {
          v.recent = [];
          v.burnUntil = now + BURN_MS * f.statusDurMult;
          v.burnTick = 0;
          this.addFx(v.by, 'ignite', f.x, f.y);
          this.sfx(v.by, 'flame-burst', f.x, 1, 0.7);
          if (f === this.api.npc) this.relay(v.by, 'lth-ig');
        }
      }
      if (now < v.burnUntil && sim) {
        v.burnTick += dtMs;
        while (v.burnTick >= BURN_TICK_MS) {
          v.burnTick -= BURN_TICK_MS;
          this.hit(v.by, f, BURN_TICK_DMG, { dot: true });
        }
      }
      v.hpLast = f.hp;

      // Tied behind a horse: dragged to its hindquarters (by the sim that owns the body).
      if (now < v.tiedUntil) {
        const r = this.side(v.by).ride;
        const rider = this.fighter(v.by);
        if (!r || !this.alive(rider)) v.tiedUntil = 0;
        else if (this.owns(f)) {
          const bx = rider.x - Math.cos(r.heading) * TIE_BACK;
          const by = rider.y - Math.sin(r.heading) * TIE_BACK;
          const k = Math.min(1, (dtMs / 1000) * 12);
          this.hold(f, 80);
          this.place(f, f.x + (bx - f.x) * k, f.y + (by - f.y) * k);
        }
      }

      // The lasso's grip, whichever side holds it.
      let slow = 0;
      let vuln = branded ? BRAND_VULN : 1;
      for (const o of BOTH) {
        const l = this.side(o).lasso;
        if (l && l.target === f) {
          slow = Math.max(slow, LASSO_SLOW * l.tight);
          vuln *= 1 + LASSO_VULN * l.tight;
        }
      }
      f.leatherSlowMult = 1 - slow;
      f.leatherIncomingMult = vuln;
      this.marked.add(f);
      touched.add(f);

      const lassoed = BOTH.some((o) => this.side(o).lasso?.target === f || this.side(o).yank?.target === f);
      if (!branded && now >= v.burnUntil && now >= v.stunUntil && now >= v.tiedUntil && !lassoed) this.victims.delete(f);
    }
    for (const f of this.marked) {
      if (touched.has(f)) continue;
      f.leatherSlowMult = 1;
      f.leatherIncomingMult = 1;
      this.marked.delete(f);
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const hg = this.horseGfx!;
    const ag = this.airGfx!;
    gg.clear();
    hg.clear();
    ag.clear();
    const now = this.now;
    const t = this.t;

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      const f = this.fighter(owner);
      const hand = this.alive(f) ? this.handOf(owner) : null;

      if (s.ride && this.alive(f)) {
        const r = s.ride;
        const appear = Math.min(1, (now - r.born) / 260) * Math.min(1, (r.until - now) / 260);
        const moving = Math.min(1, Math.hypot(f.x - r.lastX, f.y - r.lastY) > 0.3 ? 1 : 0.3);
        drawHorse(hg, col, f.x, f.y + 4, r.heading, t, moving, appear);
      }
      for (const e of s.fx) {
        const k = (now - e.born) / 420;
        if (e.kind === 'trample') drawTrample(gg, col, e.x, e.y, k, e.seed);
        else if (e.kind === 'snap') drawRopeSnap(ag, col, e.x, e.y, k, e.seed);
        else if (e.kind === 'ignite') drawIgnite(ag, col, e.x, e.y, k);
        else drawCrack(ag, col, e.x, e.y, k, e.seed, e.kind === 'crack-big');
      }
      for (const st of s.strands) drawStrand(ag, col, st.x, st.y, Math.atan2(st.vy, st.vx), t);
      for (const u of s.bullets) drawBullet(ag, col, u.x, u.y, Math.atan2(u.vy, u.vx));
      for (const m of s.muzzles) drawMuzzle(ag, col, m.x, m.y, m.ang, (now - m.born) / 140, m.big);
      for (const tr of s.tracers) drawTracer(ag, col, tr.x1, tr.y1, tr.x2, tr.y2, (now - tr.born) / TRACER_MS, tr.branded);
      if (hand && s.whip.out && s.whip.pts.length) drawWhip(ag, col, s.whip.pts, 1, s.whip.glow);
      if (hand && s.gun) {
        const g = s.gun;
        drawStrap(ag, col, hand.x, hand.y, g.x, g.y, t, 1);
        const firing = now - g.born > GUN_OUT_MS && g.shots < this.gunShots(owner);
        drawRevolver(ag, col, g.x, g.y, firing ? g.aim : g.rot, 1.15, 1);
      }
      if (hand && s.loop) drawLassoFlying(ag, col, hand.x, hand.y, s.loop.x, s.loop.y, LOOP_R, s.loop.rot, t);
      if (hand && s.lasso) {
        const l = s.lasso;
        drawNoose(ag, col, hand.x, hand.y, l.target.x, l.target.y, this.bodyR(l.target), l.tight, t, this.isBranded(l.target));
      }
      if (hand && s.yank) {
        const y = s.yank;
        drawNoose(ag, col, hand.x, hand.y, y.target.x, y.target.y, this.bodyR(y.target), 1, t, false);
      }
      for (const p of s.pokes) {
        if (!this.alive(f)) break;
        const k = (now - p.born) / POKE_MS;
        const reach = 24 + (BRAND_REACH - 24) * Math.sin(Math.min(1, k) * Math.PI);
        drawBrandIron(ag, col, f.x, f.y, p.ang, reach, t);
      }
      // The quick-reload dial (only the owner's own; the other machine has no dial to press).
      if (s.reload && this.alive(f) && (owner === 'player' || this.simulates('npc'))) {
        const r = s.reload;
        drawReloadDial(ag, this.focus(owner, 'gunslinger') ? (c) => c : col, f.x, f.y - 58, Math.min(1, (now - r.start) / RELOAD_MS), RELOAD_ZONE, r.failed, t);
      }
      // Quick reload landed: the barrel glows white-hot in hand for a moment.
      if (now < s.hotUntil && this.alive(f) && hand) {
        const a = this.aimOf(owner);
        drawRevolver(ag, col, hand.x + Math.cos(a) * 6, hand.y + Math.sin(a) * 6, a, 1.1, 1, (s.hotUntil - now) / HOT_MS);
      }
    }

    for (const [f, v] of this.victims) {
      const col = this.col(v.by);
      if (!f.visible || f.alpha <= 0.1) continue;
      if (now < v.brandUntil) drawBrandMark(ag, col, f.x, f.y, t, Math.min(1, (v.brandUntil - now) / 400), v.brandUntil - now);
      if (now < v.burnUntil) drawBrandFire(ag, col, f.x, f.y, this.bodyR(f), t, Math.min(1, (v.burnUntil - now) / 400));
      if (now < v.stunUntil && v.stunUntil - now > 60) drawStun(ag, col, f.x, f.y, t, 1);
      if (now < v.tiedUntil) {
        const r = this.side(v.by).ride;
        const rider = this.fighter(v.by);
        if (r && this.alive(rider)) {
          drawTied(ag, col, rider.x - Math.cos(r.heading) * 30, rider.y - Math.sin(r.heading) * 30, f.x, f.y, this.bodyR(f), t, 1);
        }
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
      const riding = !!s.ride;
      av.setHold(riding ? (s.ride!.ammo > 0 ? 'gun' : 'ride') : s.lasso ? 'draw' : s.whip.out && s.whip.held ? 'reach' : null, ang);
      if (av instanceof LeatherAvatar) {
        av.gunOut = !!s.gun;
        av.riding = riding;
        av.rifleAmmo = riding ? s.ride!.ammo : -1;
        av.rifleAim = ang;
      }
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  /** The player's keys. Registered kits read their own input. */
  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isLeather('player')) { this.ptrWas = false; return; }
    const p = this.api.player;
    if (!this.alive(p)) return;
    const s = this.sides.player;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;

    const down = pointer.leftButtonDown();
    const rising = down && !this.ptrWas;
    this.ptrWas = down;
    if (rising) {
      if (s.ride && s.ride.ammo > 0) {
        if (this.now >= s.ride.rifleNext) this.fireRifle('player', Math.atan2(mouseY - p.y, mouseX - p.x));
      } else {
        p.castAbility(LEATHER_ID.whip, ctx());
      }
    }
    if (just(eKey)) {
      if (s.reload) this.tryQuickReload('player');
      else if (!s.gun) p.castAbility(LEATHER_ID.barrel, ctx());
    }
    if (just(rKey)) {
      if (s.lasso) this.yank('player');
      else if (!s.loop) p.castAbility(LEATHER_ID.lasso, ctx());
    }
    if (just(fKey)) p.castAbility(LEATHER_ID.brand, ctx());
    if (just(qKey) && !s.ride) p.castAbility(LEATHER_ID.steed, ctx());
  }

  getPlayerSpeedMult(): number { return this.api.player.leatherSlowMult; }
  getNpcSpeedMult(): number { return this.api.npc.leatherSlowMult; }

  /** Riding the horse: skate along its heading. Stunned, hauled or tied by a Leather: held. */
  playerVelocity(speed: number): { vx: number; vy: number } | null {
    if (this.isPlayerControlLost()) return { vx: 0, vy: 0 };
    if (!this.isLeather('player')) return null;
    const r = this.sides.player.ride;
    if (!r) return null;
    const sp = speed * RIDE_SPEED;
    return { vx: Math.cos(r.heading) * sp, vy: Math.sin(r.heading) * sp };
  }

  isPlayerControlLost(): boolean {
    const me = this.api.player;
    if (!me) return false;
    const v = this.victims.get(me);
    const now = this.now;
    if (v && (now < v.stunUntil || now < v.tiedUntil)) return true;
    return BOTH.some((o) => this.side(o).yank?.target === me);
  }

  locksNpc(time: number): boolean {
    return this.isLeather('npc') && this.simulates('npc') && !!this.sides.npc.ride && time < this.sides.npc.ride.until;
  }

  /** On the horse the click is the hunting rifle, while it has rounds. */
  getCharges(abilityId: string): AbilityCharges | null {
    const ride = this.sides.player.ride;
    return abilityId === LEATHER_ID.whip && ride && ride.ammo > 0 ? { have: ride.ammo, max: RIFLE_AMMO } : null;
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === LEATHER_ID.lasso && s.lasso) return 1;
    if (abilityId === LEATHER_ID.barrel && s.reload) return 1;
    if (abilityId === LEATHER_ID.steed && s.ride) return Math.max(0, (s.ride.until - time) / RIDE_MS);
    return null;
  }

  /** Online pseudo-casts: anything `lth-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('lth-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const s = this.sides.npc;
    const me = this.api.player;
    switch (parts[0]) {
      case 'lth-w':
        s.whip.held = true;
        s.whip.tgtX = this.mirrorX(n(1));
        s.whip.tgtY = n(2);
        break;
      case 'lth-w0':
        s.whip.held = false;
        s.whip.releasedAt = this.now;
        break;
      case 'lth-cr':
        this.addFx('npc', 'crack-big', this.mirrorX(n(1)), n(2));
        s.whip.glow = 1;
        break;
      case 'lth-st':
        if (this.alive(me)) this.stun('npc', me, n(1));
        break;
      case 'lth-br':
        if (this.alive(me)) this.brand('npc', me);
        break;
      case 'lth-ig':
        if (this.alive(me)) {
          const v = this.victim(me, 'npc');
          v.burnUntil = this.now + BURN_MS;
          this.addFx('npc', 'ignite', me.x, me.y);
        }
        break;
      case 'lth-lc':
        if (this.alive(me)) this.catchLasso('npc', me);
        break;
      case 'lth-ls':
        this.snapLasso('npc');
        break;
      case 'lth-yk':
        if (!s.lasso && this.alive(me)) s.lasso = { target: me, tight: 1, lastX: me.x, lastY: me.y, born: this.now, burnTick: 0 };
        this.yank('npc');
        break;
      case 'lth-sd': {
        const f = this.api.npc;
        const a = Math.PI - n(1);
        s.strands.push({ x: f.x, y: f.y, vx: Math.cos(a) * STRAND_SPEED, vy: Math.sin(a) * STRAND_SPEED, traveled: 0 });
        break;
      }
      case 'lth-tie':
        if (this.alive(me)) this.tie('npc', me);
        break;
      case 'lth-rf':
        if (s.ride) this.fireRifle('npc', Math.PI - n(1));
        break;
      default:
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Lasso → Yank → Brand: haul a lassoed target into the iron's reach, then poke.
  //   Lasso → Yank before it snaps: a rope about to go slack is spent on a haul instead.
  //   Brand → Lasso: rope burn on the branded — lasso whoever wears the mark.
  //   Brand → Barrel Whip: quick reloads (the kit's tick catches the band, by difficulty).
  //   Brand → Trusty Steed: the rifle hits branded targets 2.5× — mount up on a brand.
  //   Brand → fire: burst a fresh brand (Barrel Whip's six rounds, a crack) to light it.
  //   Wrangler focus: the haul itself brands, so haul as soon as the rope catches.
  //   Whip crack: the edge is the strong part — keep the target at the tip's distance.

  /** The lasso holds the target and is worth spending on a haul now. */
  npcYankWorth(t: Fighter): boolean {
    const l = this.sides.npc.lasso;
    if (!l || l.target !== t) return false;
    const n = this.api.npc;
    const d = Math.hypot(t.x - n.x, t.y - n.y);
    if (this.focus('npc', 'wrangler') && !this.isBranded(t)) return true;
    const brandReady = n.getCooldownRatio(LEATHER_ID.brand) >= 1;
    if (brandReady && !this.isBranded(t) && d > BRAND_REACH + 10) return true;
    return l.tight < 0.25;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const s = this.sides.npc;
    const branded = this.isBranded(t);

    if (!b.skipSpecials) {
      // Lasso → Yank (→ Brand next tick).
      if (this.npcYankWorth(t) && this.yank('npc')) return LEATHER_ID.lasso;
      // Brand anything in the iron's reach that isn't wearing one.
      if (!branded && b.dist < BRAND_REACH + 12) { const c = cast(LEATHER_ID.brand, t.x, t.y); if (c) return c; }
      // Branded: the rifle is worth 2.5× — mount up; and the Barrel Whip burst lights the fire.
      if (branded && b.dist < 380) { const c = cast(LEATHER_ID.steed, t.x, t.y); if (c) return c; }
      if (!s.gun && b.dist < GUN_REACH + 180) {
        const c = branded || b.dist > WHIP_LEN || this.focus('npc', 'gunslinger') ? cast(LEATHER_ID.barrel, t.x, t.y) : null;
        if (c) return c;
      }
      // Brand → Lasso (rope burn), or a lasso to set up the haul.
      if (!s.lasso && !s.loop && b.dist < this.loopRange('npc') * 0.9) { const c = cast(LEATHER_ID.lasso); if (c) return c; }
    }
    // Hold the whip's crack distance.
    const want = this.whipLen('npc') * 0.85;
    if (!s.lasso) {
      const a = Math.atan2(b.self.y - t.y, b.self.x - t.x);
      if (Math.abs(b.dist - want) > 35) b.moveToward(t.x + Math.cos(a) * want, t.y + Math.sin(a) * want, 12);
    }
    if (b.dist < this.whipLen('npc') + 25) return cast(LEATHER_ID.whip, t.x, t.y);
    return null;
  }
}
