import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { clearDebuffs, stripOneBuff } from '../../combat/StatusEffects';
import { ABILITY_TAGS } from '../../data/AbilityTags';
import { ACID, AcidColorFn, AcidFx, AcidTones, POISONS, PoisonKind } from './AcidVisuals';
import {
  drawCrawler, drawGib, drawGoo, drawHost, drawOrgan, drawSick, drawSubject, drawZone,
} from './VenomSymptomVisuals';

type Owner = 'player' | 'npc';
const BOTH: Owner[] = ['player', 'npc'];

/**
 * Venom's symptoms: everything a poison makes a body *do*.
 *
 * - **Disintegrating**: a chunk drops off every second, taking a sliver of max health with it.
 * - **Paralyzing**: seizures. A twitch, then a collapse and a random ability in a random direction.
 * - **Purging**: vomiting. A positive effect lost and acid sprayed in front of them, every two seconds.
 * - **Melting**: goo. Slow, a wider body to hit, acid wherever they go.
 *
 * It also holds what the upgrades and mastery build from those four: the six synergies (E+), the
 * filled bombs' zones (R+), the self-injected boons and their own six combos (Click+ with E+), the
 * Shed Host (F+) and the Test Subject.
 *
 * Online, the venom's own sim decides every chunk, fit and heave and relays it; the victim's sim
 * does what only it can do to its own fighter (lose max health, lose a buff, fire off an ability).
 */

// ── Tunables ──────────────────────────────────────────────────────────────

const CHUNK_EVERY_MS = 1000;
const CHUNK_DAMAGE = 3;
/** Max health each chunk takes, and the most all of them can take from one body in a match. */
const CHUNK_MAX_HP_FRAC = 0.015;
const CHUNK_MAX_HP_CAP = 4;
const CHUNK_TOTAL_FRAC = 0.2;

const FIRST_FIT_MS = 1800;
const FIT_EVERY_MS = 3400;
const FIT_WARN_MS = 600;
const FIT_MS = 900;
const FITS_PER_DOSE = 2;
/** Whatever sets them off (shots, bombs, the test subject), fits never come faster than this. */
const FIT_MIN_GAP_MS = 2500;
const FIT_WINDOW_MS = 8000;

const FIRST_VOMIT_MS = 700;
const VOMIT_EVERY_MS = 2000;
const VOMIT_RANGE = 95;
const VOMIT_HALF_ANGLE = 0.45;
const VOMIT_STREAM_RANGE = 220;
const VOMIT_STREAM_HALF_ANGLE = 0.13;
const VOMIT_RING_R = 85;

const GOO_WALK_MULT = 0.65;
const GOO_HITBOX = 1.35;
const GOO_DRIP_MS = 350;
const GOO_DRIP_RADIUS = 17;

// Synergies (E+)
const SHAKEN_CHUNKS = 3;
const CHUNK_POOL_RADIUS = 24;
const ORGAN_HEAL = 10;
const ORGAN_MS = 7000;
const ORGAN_MAX = 2;
const ORGAN_REACH = 32;

// Poison bombs (R+)
const CLOUD_MS = 4000;
const CLOUD_TICK_MS = 500;
const HEAVE_SUCK_MS = 700;
const HEAVE_SUCK_SPEED = 270;
const HEAVE_REACH = 1.35;
const HEAVE_FLING_MS = 260;
const HEAVE_FLING_SPEED = 620;
const SINK_MS = 4000;
const SINK_FULL_MS = 1600;
const SINK_WALK_MULT = 0.3;
const SINK_STUCK_MS = 1200;

// Self-Inject boons (Click+)
const CRAWLER_GAP_MS = 400;
const CRAWLER_MAX = 6;
const CRAWLER_SPEED = 165;
const CRAWLER_FAST = 360;
const CRAWLER_LIFE_MS = 4500;
const CRAWLER_TOXIN = 4;
const CRAWLER_POOL = 20;
const CRAWLER_HEAL = 6;
const JERK_EVERY_MS = 2000;
const JERK_QUICK_MS = 1000;
const JERK_MS = 110;
const JERK_DIST = 46;
const JERK_DIST_LONG = 74;
const JERK_SEE = 95;
const JERK_LANE = 36;
const SPRAY_RANGE = 135;
const SPRAY_HALF_ANGLE = 0.5;
const SPRAY_STREAM_RANGE = 290;
const SPRAY_STREAM_HALF_ANGLE = 0.14;
const SPRAY_DAMAGE_FRAC = 0.75;
const CONVULSE_R = 85;
const CONVULSE_DAMAGE = 6;

// Shed Host (F+)
const HOST_MS = 4000;
const HOST_HIT_R = 28;
const HOST_POOL = 40;

// Test Subject (mastery)
const SUBJECT_MS = 10000;
const SUBJECT_HIT_R = 26;
const SUBJECT_DOSE = 0.5;

// ── Interfaces ────────────────────────────────────────────────────────────

/** What the symptoms need from the kit that owns them. */
export interface SymptomHost {
  readonly scene: Phaser.Scene;
  readonly now: number;
  readonly bounds: Phaser.Geom.Rectangle;
  readonly player: Fighter;
  readonly projectiles: Phaser.Physics.Arcade.Group;
  readonly isOnline: boolean;
  readonly isInvasion: boolean;
  fighter(owner: Owner): Fighter;
  allFighters(): Fighter[];
  targetsOf(owner: Owner): Fighter[];
  poisonerOf(f: Fighter): Owner;
  alive(f: Fighter | null | undefined): boolean;
  bodyR(f: Fighter): number;
  isVenom(owner: Owner): boolean;
  isReplica(owner: Owner): boolean;
  isBurrowed(owner: Owner): boolean;
  up(owner: Owner, slot: string): boolean;
  onAcid(owner: Owner, x: number, y: number): boolean;
  nearestAcid(owner: Owner, x: number, y: number, maxDist: number): { x: number; y: number } | null;
  paint(owner: Owner, x: number, y: number, radius: number): void;
  splat(owner: Owner, x: number, y: number, radius: number): void;
  fx(owner: Owner): AcidFx;
  tones(owner: Owner): AcidTones;
  col(owner: Owner): AcidColorFn;
  hit(owner: Owner, t: Fighter, amount: number, opts: { source?: object; sourceX?: number; sourceY?: number; dot?: boolean }): void;
  addToxin(t: Fighter, n: number): void;
  applyPoison(owner: Owner, t: Fighter, kind: PoisonKind, scale?: number): void;
  noteHit(owner: Owner, t: Fighter): void;
  relay(owner: Owner, id: string): void;
  /** Fire one of a fighter's own abilities at a point, through its ordinary cast. False when it cannot. */
  castFor(f: Fighter, abilityId: string, x: number, y: number): boolean;
}

/** Everything the kit remembers about one body. */
interface Sick {
  chunkAt: number;
  vomitAt: number;
  fitsLeft: number;
  fitAt: number;
  warned: boolean;
  /** When this body's recent fits happened, whatever caused them. */
  fits: number[];
  fitUntil: number;
  warnUntil: number;
  stunUntil: number;
  /** Max health when the first chunk fell, and how much chunks have taken since. */
  baseMax: number;
  taken: number;
  gooed: boolean;
  dripAt: number;
  dripX: number;
  dripY: number;
  /** The sinkhole this frame: 0 clear, 1 up to the neck. */
  mire: number;
  stuckUntil: number;
  flingUntil: number;
  flingVx: number;
  flingVy: number;
  huskStripped: boolean;
}

interface Gib { owner: Owner; x0: number; y0: number; x1: number; y1: number; born: number; color: number; seed: number; pool: boolean; landed: boolean }
interface Organ { owner: Owner; x: number; y: number; born: number; seed: number }
interface Zone {
  owner: Owner; kind: PoisonKind; x: number; y: number; r: number; born: number; until: number;
  tickAt: number; thrown: boolean; sink: Map<Fighter, number>; freed: Set<Fighter>;
}
interface Crawler { owner: Owner; x: number; y: number; born: number; speed: number; home: boolean; seed: number; ang: number }
interface Standin { x: number; y: number; born: number; until: number; seed: number }
interface Subject extends Standin { real: Fighter | null; color: number; dosed: number[] }

interface Self {
  crawlAt: number;
  hpSeen: number;
  jerkAt: number;
  jerkUntil: number;
  jerkVx: number;
  jerkVy: number;
  host: Standin | null;
  subject: Subject | null;
}

type VomitMode = 'cone' | 'stream' | 'ring';
const VOMIT_CODE: VomitMode[] = ['cone', 'stream', 'ring'];

const makeSelf = (): Self => ({
  crawlAt: 0, hpSeen: -1, jerkAt: 0, jerkUntil: 0, jerkVx: 0, jerkVy: 0, host: null, subject: null,
});

const dist = Phaser.Math.Distance.Between;

export class VenomSymptoms {
  private sick = new Map<Fighter, Sick>();
  /** The walk speed this kit last wrote on a body, so it can raise its own slow without lifting anyone else's. */
  private walked = new Map<Fighter, number>();
  private gibs: Gib[] = [];
  private organs: Organ[] = [];
  private zones: Zone[] = [];
  private crawlers: Crawler[] = [];
  private selves: Record<Owner, Self> = { player: makeSelf(), npc: makeSelf() };
  private decoy: Fighter | null = null;
  /** Relayed events carry a running number: OnlineKit drops an id it sent a moment ago. */
  private serial = 0;

  constructor(private readonly h: SymptomHost) {}

  reset(): void {
    for (const [f, s] of this.sick) if (s.gooed && f.active) this.setGoo(f, s, false);
    for (const f of this.walked.keys()) if (f.active) f.walkSpeedMult = 1;
    this.sick.clear();
    this.walked.clear();
    this.gibs = [];
    this.organs = [];
    this.zones = [];
    this.crawlers = [];
    this.selves = { player: makeSelf(), npc: makeSelf() };
    this.decoy = null;
  }

  // ── Helpers ───────────────────────────────────────────────────────────

  private of(f: Fighter): Sick {
    let s = this.sick.get(f);
    if (!s) {
      s = {
        chunkAt: 0, vomitAt: 0, fitsLeft: 0, fitAt: 0, warned: false, fits: [], fitUntil: 0, warnUntil: 0, stunUntil: 0,
        baseMax: 0, taken: 0, gooed: false, dripAt: 0, dripX: f.x, dripY: f.y, mire: 0, stuckUntil: 0,
        flingUntil: 0, flingVx: 0, flingVy: 0, huskStripped: false,
      };
      this.sick.set(f, s);
    }
    return s;
  }

  private send(owner: Owner, id: string): void { this.h.relay(owner, `${id}-${this.serial++ % 1000}`); }

  /** Which of the four are running on a body. */
  private running(f: Fighter): [boolean, boolean, boolean, boolean] {
    const t = this.h.now;
    return [t < f.venomRotUntil, t < f.venomParalyzedUntil, t < f.purgedUntil, t < f.venomMeltingUntil];
  }

  /** A boon is running on that side's venom. */
  boon(owner: Owner, kind: PoisonKind): boolean {
    const f = this.h.fighter(owner);
    return this.h.isVenom(owner) && this.h.alive(f) && this.h.now < f.venomBoonUntil[kind];
  }

  /** Two boons together, with Poison Synergy (E+) owned. */
  private combo(owner: Owner, a: PoisonKind, b: PoisonKind): boolean {
    return this.boon(owner, a) && this.boon(owner, b) && this.h.up(owner, 'e');
  }

  /** Where a body is facing: the player knows; a bot or husk faces whoever it is fighting. */
  private faceOf(f: Fighter): number {
    const p = this.h.player;
    if (f === p || this.h.isOnline) return f.facingAngle;
    return Math.atan2(p.y - f.y, p.x - f.x);
  }

  /** Slide a body that this sim moves. A remote one is moved by its own machine, which has the same zone. */
  private drag(f: Fighter, dx: number, dy: number): void {
    if (f.netGhost) return;
    const b = this.h.bounds, r = this.h.bodyR(f);
    f.setPosition(Phaser.Math.Clamp(f.x + dx, b.x + r, b.right - r), Phaser.Math.Clamp(f.y + dy, b.y + r, b.bottom - r));
  }

  private inCone(f: Fighter, x: number, y: number, ang: number, range: number, half: number): boolean {
    const d = dist(x, y, f.x, f.y), r = this.h.bodyR(f);
    if (d > range + r) return false;
    if (d < r + 16) return true;
    const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(f.y - y, f.x - x) - ang));
    return off <= half + Math.asin(Math.min(1, r / d));
  }

  /** Acid thrown out of a mouth: a cone of dabs from (x, y), a narrow one reaching further. */
  private paintCone(owner: Owner, x: number, y: number, ang: number, range: number, half: number): void {
    for (let d = 22; d <= range; d += 13) {
      const w = Math.tan(half) * d;
      for (let k = -w; k <= w + 0.1; k += 13) {
        this.h.paint(owner, x + Math.cos(ang) * d - Math.sin(ang) * k, y + Math.sin(ang) * d + Math.cos(ang) * k, 9);
      }
    }
    const fx = this.h.fx(owner), tones = this.h.tones(owner);
    fx.muzzleSpray(x + Math.cos(ang) * 16, y + Math.sin(ang) * 16, ang, range / 80, 8, tones);
    fx.droplets(x, y, Math.round(8 + range / 18), { speed: range * 2.1, angle: ang, spread: half * 2, size: 3.2, life: 460, fall: 20, depth: 8, tones });
    fx.fizz(x + Math.cos(ang) * range * 0.7, y + Math.sin(ang) * range * 0.7, 5, 26, 5, tones);
  }

  private paintRing(owner: Owner, x: number, y: number, r: number): void {
    this.h.splat(owner, x, y, r);
    this.h.fx(owner).splash(x, y, r, { droplets: 18, fizz: 5, depth: 8, tones: this.h.tones(owner) });
  }

  // ── The four symptoms ─────────────────────────────────────────────────

  /** A poison was just laid on `t`: set its symptom's clock. `scale` < 1 is a Test Subject's half dose. */
  dosed(t: Fighter, kind: PoisonKind, wasRunning: boolean, scale: number): void {
    const s = this.of(t), now = this.h.now;
    if (kind === 0 && !wasRunning) s.chunkAt = now + CHUNK_EVERY_MS;
    if (kind === 1) {
      if (!wasRunning || s.fitsLeft <= 0) { s.fitAt = now + FIRST_FIT_MS; s.warned = false; }
      s.fitsLeft = Math.max(s.fitsLeft, scale < 1 ? 1 : FITS_PER_DOSE);
    }
    if (kind === 2 && !wasRunning) s.vomitAt = now + FIRST_VOMIT_MS;
  }

  /**
   * One chunk off `t`: a little damage, a sliver of max health for the rest of the match (up to a
   * fifth of it), and a lump of them on the floor.
   */
  private dropChunk(owner: Owner, t: Fighter): void {
    if (!this.h.alive(t) || t.netAuthoritativeDamage) return;
    const s = this.of(t);
    if (s.baseMax <= 0) s.baseMax = t.maxHp;
    const sliver = Math.max(1, Math.min(CHUNK_MAX_HP_CAP, Math.round(s.baseMax * CHUNK_MAX_HP_FRAC)));
    const loss = Math.max(0, Math.min(sliver, Math.floor(s.baseMax * CHUNK_TOTAL_FRAC) - s.taken));
    const pool = this.h.up(owner, 'e') && this.h.now < t.venomMeltingUntil;
    s.taken += loss;
    if (loss > 0 && !t.netGhost) t.reduceMaxHp(loss);
    this.send(owner, `acid-chip-${loss}-${pool ? 1 : 0}`);
    this.flingGib(owner, t, pool);
    this.h.hit(owner, t, CHUNK_DAMAGE, { source: this.sick, sourceX: t.x, sourceY: t.y, dot: true });
    this.h.noteHit(owner, t);
  }

  private flingGib(owner: Owner, t: Fighter, pool: boolean): void {
    const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 26;
    if (this.gibs.length > 60) this.gibs.shift();
    this.gibs.push({
      owner, x0: t.x, y0: t.y, x1: t.x + Math.cos(a) * d, y1: t.y + Math.sin(a) * d * 0.7 + 8,
      born: this.h.now, color: t.element?.color ?? 0x8a9a7a, seed: Math.random() * 6, pool, landed: false,
    });
    this.h.fx(owner).ring(t.x, t.y, 4, 22, POISONS[0].color, 220, 2.5, 8);
  }

  /** Set off a fit, unless this body has had as many as it can take. Returns whether it seized. */
  private tryFit(owner: Owner, t: Fighter): boolean {
    if (!this.h.alive(t) || t.netAuthoritativeDamage || t.isInvincible || t.unstoppable) return false;
    const s = this.of(t), now = this.h.now;
    s.fits = s.fits.filter((at) => now - at < FIT_WINDOW_MS);
    if (s.fits.length >= FITS_PER_DOSE || (s.fits.length > 0 && now - s.fits[s.fits.length - 1] < FIT_MIN_GAP_MS)) return false;
    s.fits.push(now);
    this.send(owner, 'acid-fit');
    this.seize(owner, t);
    if (!this.h.up(owner, 'e')) return true;
    const [rot, , purge] = this.running(t);
    // Disintegrating + Paralyzing: the fit shakes extra chunks loose.
    if (rot) for (let i = 0; i < SHAKEN_CHUNKS; i++) this.dropChunk(owner, t);
    // Paralyzing + Purging: and it all comes up at once, every way.
    if (purge) this.vomit(owner, t, 'ring');
    return true;
  }

  /** The fit itself: one of their own abilities goes off somewhere at random, then they go down. */
  private seize(owner: Owner, t: Fighter): void {
    const now = this.h.now;
    const s = this.of(t);
    if (!t.netGhost) this.randomCast(t);
    s.fitUntil = now + FIT_MS;
    s.warnUntil = 0;
    this.stun(t, FIT_MS);
    const fx = this.h.fx(owner);
    fx.ring(t.x, t.y, 6, 54, POISONS[1].color, 360, 4, 8);
    fx.ring(t.x, t.y, 4, 32, POISONS[1].dark, 280, 5, 8);
  }

  private stun(t: Fighter, ms: number): void {
    if (t.unstoppable) return;
    const s = this.of(t);
    s.stunUntil = Math.max(s.stunUntil, this.h.now + ms);
    t.applyDisarm(ms);
    t.stunnedUntil = Math.max(t.stunnedUntil, Date.now() + ms);
    if (!t.isPlayerFighter) t.earthStunnedUntil = Math.max(t.earthStunnedUntil, this.h.now + ms);
  }

  /**
   * Which ability a fit fires: any that is ready and goes off on a plain press, never the
   * ultimate, and the click if nothing else will do.
   */
  private randomCast(t: Fighter): void {
    const abilities = t.element?.abilities ?? [];
    const plain = abilities.filter((a) => a.displayKey !== 'Q' && !a.isUltimate && a.displayKey !== 'Click'
      && !ABILITY_TAGS[a.id]?.some((tag) => tag !== 'rmb') && t.getCooldownRatio(a.id) >= 1);
    const click = abilities.find((a) => a.displayKey === 'Click');
    const order = Phaser.Utils.Array.Shuffle([...plain]);
    if (click) order.splice(Math.floor(Math.random() * (order.length + 1)), 0, click);
    const a = Math.random() * Math.PI * 2;
    for (const ability of order) {
      if (this.h.castFor(t, ability.id, t.x + Math.cos(a) * 240, t.y + Math.sin(a) * 240)) return;
    }
  }

  /** `t` throws up: one positive effect gone, and a spray of the venom's acid across the floor. */
  private vomit(owner: Owner, t: Fighter, mode: VomitMode): void {
    if (!this.h.alive(t) || t.netAuthoritativeDamage) return;
    stripOneBuff(t);
    this.stripHusk(t);
    // Disintegrating + Purging: an organ comes up with it, and the venom can eat it.
    const organ = mode !== 'ring' && this.h.up(owner, 'e') && this.h.now < t.venomRotUntil
      && this.organs.filter((o) => o.owner === owner).length < ORGAN_MAX;
    this.send(owner, `acid-vom-${VOMIT_CODE.indexOf(mode)}-${organ ? 1 : 0}`);
    this.spew(owner, t, mode, organ);
  }

  /** The part of a vomit both sims do: the acid, the mess, the organ. */
  private spew(owner: Owner, t: Fighter, mode: VomitMode, organ: boolean): void {
    const ang = this.faceOf(t);
    if (mode === 'ring') this.paintRing(owner, t.x, t.y, VOMIT_RING_R);
    else if (mode === 'stream') this.paintCone(owner, t.x, t.y, ang, VOMIT_STREAM_RANGE, VOMIT_STREAM_HALF_ANGLE);
    else this.paintCone(owner, t.x, t.y, ang, VOMIT_RANGE, VOMIT_HALF_ANGLE);
    if (!organ) return;
    const b = this.h.bounds;
    this.organs.push({
      owner, x: Phaser.Math.Clamp(t.x + Math.cos(ang) * 70, b.x + 20, b.right - 20),
      y: Phaser.Math.Clamp(t.y + Math.sin(ang) * 70, b.y + 20, b.bottom - 20), born: this.h.now, seed: Math.random() * 6,
    });
  }

  /** A husk's baked-in bonuses come up with the first heave: its extra speed and its extra health. */
  private stripHusk(t: Fighter): void {
    const v = (t as unknown as { variant?: { hpMult?: number; speedMult?: number } }).variant;
    const s = this.of(t);
    if (!v || s.huskStripped) return;
    s.huskStripped = true;
    if (v.speedMult && v.speedMult > 1) t.purgeSpeedMult = Math.min(t.purgeSpeedMult, 1 / v.speedMult);
    if (v.hpMult && v.hpMult > 1) t.reduceMaxHp(t.maxHp - Math.max(1, Math.round(t.maxHp / v.hpMult)));
  }

  private setGoo(f: Fighter, s: Sick, on: boolean): void {
    s.gooed = on;
    f.hitboxMult *= on ? GOO_HITBOX : 1 / GOO_HITBOX;
    f.applySizeMult();
  }

  /** The single write of `walkSpeedMult`: the slowest thing this kit is doing to that body. */
  private walk(f: Fighter, want: number): void {
    const wrote = this.walked.get(f);
    if (want >= 1) {
      if (wrote !== undefined) { this.walked.delete(f); f.walkSpeedMult = 1; }
      return;
    }
    f.walkSpeedMult = wrote !== undefined && f.walkSpeedMult === wrote ? want : Math.min(f.walkSpeedMult, want);
    this.walked.set(f, f.walkSpeedMult);
  }

  // ── Per frame ─────────────────────────────────────────────────────────

  update(time: number, delta: number): void {
    this.updateZones(time, delta);
    for (const f of this.h.allFighters()) this.updateBody(f, time, delta);
    for (const owner of BOTH) this.updateSelf(owner, time, delta);
    this.updateCrawlers(time, delta);
    for (let i = this.gibs.length - 1; i >= 0; i--) {
      const gib = this.gibs[i];
      if (!gib.landed && time - gib.born >= 380) {
        gib.landed = true;
        // Disintegrating + Melting: the chunk melts into a pool where it falls.
        if (gib.pool) this.h.splat(gib.owner, gib.x1, gib.y1, CHUNK_POOL_RADIUS);
      }
      if (time - gib.born > 2600) this.gibs.splice(i, 1);
    }
    for (let i = this.organs.length - 1; i >= 0; i--) {
      const o = this.organs[i];
      if (time - o.born > ORGAN_MS) { this.organs.splice(i, 1); continue; }
      const f = this.h.fighter(o.owner);
      if (this.h.isReplica(o.owner) || !this.h.alive(f) || time - o.born < 250 || dist(f.x, f.y, o.x, o.y) > ORGAN_REACH) continue;
      this.organs.splice(i, 1);
      f.heal(ORGAN_HEAL);
      this.send(o.owner, 'acid-organ');
      this.eatFx(o);
    }
  }

  private eatFx(o: Organ): void {
    const fx = this.h.fx(o.owner);
    fx.ring(o.x, o.y, 26, 4, 0xd8405a, 260, 4, 8);
    fx.droplets(o.x, o.y, 6, { speed: 80, angle: -Math.PI / 2, spread: 2, size: 2.4, life: 380, fall: 50, depth: 8, tones: this.h.tones(o.owner) });
  }

  private updateBody(f: Fighter, time: number, delta: number): void {
    if (!f.active || f.hp <= 0) {
      const dead = this.sick.get(f);
      if (dead?.gooed && f.active) this.setGoo(f, dead, false);
      if (f.active) this.walk(f, 1);
      this.sick.delete(f);
      return;
    }
    const [rot, para, purge, melt] = this.running(f);
    if (!rot && !para && !purge && !melt && !this.sick.has(f)) return;
    const s = this.of(f);
    const owner = this.h.poisonerOf(f);
    const synergy = this.h.up(owner, 'e');

    // The venom's own sim decides these; an online victim is told.
    if (!f.netAuthoritativeDamage) {
      if (rot) {
        if (s.chunkAt === 0) s.chunkAt = time + CHUNK_EVERY_MS;
        if (time >= s.chunkAt) { s.chunkAt += CHUNK_EVERY_MS; this.dropChunk(owner, f); }
      } else s.chunkAt = 0;

      if (purge && this.h.alive(f)) {
        if (s.vomitAt === 0) s.vomitAt = time + FIRST_VOMIT_MS;
        if (time >= s.vomitAt) {
          s.vomitAt = time + VOMIT_EVERY_MS;
          // Purging + Melting: a long stream instead of a splash.
          this.vomit(owner, f, synergy && melt ? 'stream' : 'cone');
        }
      } else s.vomitAt = 0;

      if (para && s.fitsLeft > 0 && this.h.alive(f)) {
        if (!s.warned && time >= s.fitAt - FIT_WARN_MS) {
          s.warned = true;
          s.warnUntil = s.fitAt;
          this.send(owner, 'acid-twitch');
        }
        if (time >= s.fitAt) {
          this.tryFit(owner, f);
          s.fitsLeft--;
          s.fitAt = time + FIT_EVERY_MS;
          s.warned = false;
        }
      } else if (!para) { s.fitsLeft = 0; s.warned = false; }
    }

    // What a body looks and moves like is worked out on every sim, off the mirrored timers.
    if (melt !== s.gooed) this.setGoo(f, s, melt);
    if (melt && this.h.isVenom(owner)) {
      if (s.dripAt === 0) { s.dripAt = time + GOO_DRIP_MS; s.dripX = f.x; s.dripY = f.y; }
      if (time >= s.dripAt) {
        s.dripAt = time + GOO_DRIP_MS;
        this.h.paint(owner, s.dripX, s.dripY, GOO_DRIP_RADIUS);
        s.dripX = f.x;
        s.dripY = f.y;
      }
    } else s.dripAt = 0;
    // Paralyzing + Melting: legs of jelly. They cannot stop or turn on acid.
    if (synergy && para && melt && !f.unstoppable && this.h.onAcid(owner, f.x, f.y)) {
      f.inkSlipUntil = Math.max(f.inkSlipUntil, Date.now() + 220);
    }

    const held = time < s.stunUntil || time < s.stuckUntil;
    const slow = f.unstoppable ? 1 : held ? 0 : Math.min(melt ? GOO_WALK_MULT : 1, 1 - (1 - SINK_WALK_MULT) * s.mire);
    this.walk(f, slow);
    if (time < s.flingUntil) this.drag(f, s.flingVx * delta / 1000, s.flingVy * delta / 1000);
  }

  // ── Poison bombs (R+) ─────────────────────────────────────────────────

  /** A filled bomb burst here: its one effect, in place of the plain poison. */
  burst(owner: Owner, kind: PoisonKind, x: number, y: number, r: number): void {
    const now = this.h.now;
    if (kind === 1) {
      // Nerve gas: everyone in it goes down at once.
      this.zones.push(this.zone(owner, kind, x, y, r, now + 700));
      for (const t of this.h.targetsOf(owner)) if (dist(x, y, t.x, t.y) <= r + this.h.bodyR(t)) this.tryFit(owner, t);
      return;
    }
    this.zones.push(this.zone(owner, kind, x, y, r, now + (kind === 0 ? CLOUD_MS : kind === 2 ? HEAVE_SUCK_MS + 200 : SINK_MS)));
  }

  private zone(owner: Owner, kind: PoisonKind, x: number, y: number, r: number, until: number): Zone {
    return { owner, kind, x, y, r, born: this.h.now, until, tickAt: this.h.now + CLOUD_TICK_MS, thrown: false, sink: new Map(), freed: new Set() };
  }

  private updateZones(time: number, delta: number): void {
    for (const s of this.sick.values()) s.mire = 0;
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (time >= z.until) { this.zones.splice(i, 1); continue; }
      const near = (t: Fighter, k = 1): boolean => dist(z.x, z.y, t.x, t.y) <= z.r * k + this.h.bodyR(t) * 0.5;
      const targets = this.h.targetsOf(z.owner);
      if (z.kind === 0 && time >= z.tickAt) {
        z.tickAt += CLOUD_TICK_MS;
        for (const t of targets) if (near(t) && !t.isInvincible) this.dropChunk(z.owner, t);
      } else if (z.kind === 2) {
        this.heave(z, targets.filter((t) => near(t, HEAVE_REACH) && !t.unstoppable && !t.isInvincible), time, delta);
      } else if (z.kind === 3) {
        for (const t of targets) {
          const was = z.sink.get(t) ?? 0;
          const inside = near(t, 0.9) && !z.freed.has(t) && !t.unstoppable && !t.isInvincible;
          let sink = Phaser.Math.Clamp(was + delta / (inside ? SINK_FULL_MS : -500), 0, 1);
          if (sink >= 1) {
            // In up to the neck: stuck fast, then this hole is done with them.
            this.of(t).stuckUntil = time + SINK_STUCK_MS;
            z.freed.add(t);
            this.h.fx(z.owner).ring(t.x, t.y, 40, 8, POISONS[3].color, 420, 5, 8);
            sink = 0.99;
          }
          z.sink.set(t, sink);
          if (sink > 0) { const s = this.of(t); s.mire = Math.max(s.mire, sink); }
        }
      }
    }
  }

  /** The Heave: the pool drags everyone in, then throws them back out a buff lighter. */
  private heave(z: Zone, caught: Fighter[], time: number, delta: number): void {
    if (time < z.born + HEAVE_SUCK_MS) {
      for (const t of caught) {
        const d = dist(z.x, z.y, t.x, t.y);
        if (d < 8) continue;
        const step = Math.min(d, HEAVE_SUCK_SPEED * delta / 1000) / d;
        this.drag(t, (z.x - t.x) * step, (z.y - t.y) * step);
      }
      return;
    }
    if (z.thrown) return;
    z.thrown = true;
    for (const t of caught) {
      const away = dist(z.x, z.y, t.x, t.y) > 4 ? Math.atan2(t.y - z.y, t.x - z.x) : Math.random() * Math.PI * 2;
      const s = this.of(t);
      s.flingUntil = time + HEAVE_FLING_MS;
      s.flingVx = Math.cos(away) * HEAVE_FLING_SPEED;
      s.flingVy = Math.sin(away) * HEAVE_FLING_SPEED;
      stripOneBuff(t);
    }
    const fx = this.h.fx(z.owner);
    fx.ring(z.x, z.y, 10, z.r * 1.3, POISONS[2].color, 380, 7, 8);
    fx.splash(z.x, z.y, z.r, { droplets: 22, fizz: 4, etch: false, depth: 8, tones: this.h.tones(z.owner) });
    this.h.scene.cameras.main.shake(140, 0.004);
  }

  // ── Self-Inject boons (Click+) and their combos (with E+) ─────────────

  /** A boon just went in. Purging empties the venom of every negative effect on the spot. */
  boonGranted(owner: Owner, kind: PoisonKind): void {
    const f = this.h.fighter(owner);
    const s = this.selves[owner];
    if (kind === 1) s.jerkAt = this.h.now;
    if (kind !== 2) return;
    clearDebuffs(f);
    this.paintCone(owner, f.x, f.y, this.faceOf(f), 60, 0.5);
  }

  /** What the venom's own boons do to its speed: goo pours along acid. */
  speedMult(owner: Owner): number {
    if (!this.boon(owner, 3)) return 1;
    const f = this.h.fighter(owner);
    return this.h.onAcid(owner, f.x, f.y) ? 1.4 : 1;
  }

  /** Goo form: shots pass half their damage into it. */
  shotMult(owner: Owner): number { return this.boon(owner, 3) ? 0.5 : 1; }

  /**
   * Purging turned on yourself: Inject comes out as a mouthful instead of a needle. A wide splash,
   * or one long stream with Melting in there too.
   */
  spray(owner: Owner, ang: number, poison: PoisonKind | null, damage: number, toxin: number): void {
    const f = this.h.fighter(owner);
    const stream = this.combo(owner, 2, 3);
    const range = stream ? SPRAY_STREAM_RANGE : SPRAY_RANGE;
    const half = stream ? SPRAY_STREAM_HALF_ANGLE : SPRAY_HALF_ANGLE;
    this.paintCone(owner, f.x, f.y, ang, range, half);
    for (const t of this.h.targetsOf(owner)) {
      if (!this.inCone(t, f.x, f.y, ang, range, half)) continue;
      this.h.hit(owner, t, damage * SPRAY_DAMAGE_FRAC, { source: f, sourceX: f.x, sourceY: f.y });
      this.h.addToxin(t, toxin);
      if (poison !== null) this.h.applyPoison(owner, t, poison);
      this.h.noteHit(owner, t);
    }
    const sub = this.selves[owner].subject;
    if (sub && poison !== null) {
      const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(sub.y - f.y, sub.x - f.x) - ang));
      if (dist(f.x, f.y, sub.x, sub.y) <= range + SUBJECT_HIT_R && off <= half + 0.2) this.doseSubject(owner, poison);
    }
    // Disintegrating + Purging: a lump of you comes up with it, running.
    if (this.combo(owner, 0, 2)) this.spawnCrawler(owner, CRAWLER_FAST, ang);
  }

  private spawnCrawler(owner: Owner, speed: number, ang: number): void {
    if (this.crawlers.filter((c) => c.owner === owner).length >= CRAWLER_MAX) return;
    const f = this.h.fighter(owner);
    this.crawlers.push({ owner, x: f.x + Math.cos(ang) * 20, y: f.y + Math.sin(ang) * 20, born: this.h.now, speed, home: false, seed: Math.random() * 6, ang });
    this.h.fx(owner).ring(f.x, f.y, 6, 26, POISONS[0].color, 220, 3, 8);
  }

  private updateSelf(owner: Owner, time: number, delta: number): void {
    const s = this.selves[owner], f = this.h.fighter(owner);
    if (s.host && (time >= s.host.until || !this.h.alive(f))) s.host = null;
    if (s.subject && (time >= s.subject.until || !this.h.alive(f))) this.endSubject(owner);
    if (s.host) this.watchHost(owner, s.host);
    if (!this.h.isVenom(owner) || !this.h.alive(f)) { s.hpSeen = -1; return; }

    // Disintegrating: a hit knocks a lump off you, and it goes after whoever did it.
    if (s.hpSeen > f.hp && time >= s.crawlAt && this.boon(owner, 0)) {
      s.crawlAt = time + CRAWLER_GAP_MS;
      this.spawnCrawler(owner, CRAWLER_SPEED, Math.random() * Math.PI * 2);
    }
    s.hpSeen = f.hp;

    // Paralyzing: a nerve fires and you are not where the shot was going.
    if (time < s.jerkUntil) {
      this.drag(f, s.jerkVx * delta / 1000, s.jerkVy * delta / 1000);
      if (this.combo(owner, 1, 3)) this.h.paint(owner, f.x, f.y, 18);
    } else if (time >= s.jerkAt && this.boon(owner, 1) && !this.h.isBurrowed(owner)) {
      const shot = this.incoming(owner, f);
      if (shot) this.jerk(owner, f, s, shot, time);
    }
  }

  /** The nearest enemy shot that is about to hit this venom. */
  private incoming(owner: Owner, f: Fighter): Projectile | null {
    for (const child of this.h.projectiles.getChildren()) {
      const p = child as Projectile;
      if (!p.active || p.isHeal || p.isFromPlayer === (owner === 'player')) continue;
      const v = (p.body as Phaser.Physics.Arcade.Body | null)?.velocity;
      const dx = f.x - p.x, dy = f.y - p.y;
      if (!v || Math.hypot(dx, dy) > JERK_SEE) continue;
      const speed = Math.hypot(v.x, v.y);
      if (speed < 40 || dx * v.x + dy * v.y <= 0) continue;
      if (Math.abs(dx * v.y - dy * v.x) / speed <= JERK_LANE) return p;
    }
    return null;
  }

  private jerk(owner: Owner, f: Fighter, s: Self, shot: Projectile, time: number): void {
    const quick = this.combo(owner, 1, 3);
    s.jerkAt = time + (quick ? JERK_QUICK_MS : JERK_EVERY_MS);
    s.jerkUntil = time + JERK_MS;
    const v = (shot.body as Phaser.Physics.Arcade.Body).velocity;
    const n = Math.hypot(v.x, v.y) || 1;
    // Off the line, on whichever side of it the venom already leans.
    const lean = (f.x - shot.x) * -v.y + (f.y - shot.y) * v.x >= 0 ? 1 : -1;
    const speed = (quick ? JERK_DIST_LONG : JERK_DIST) / (JERK_MS / 1000);
    s.jerkVx = (-v.y / n) * lean * speed;
    s.jerkVy = (v.x / n) * lean * speed;
    // That shot misses, however wide its body: everything else still has to.
    const prev = shot.hitOverride;
    shot.hitOverride = (t) => t === f || (prev?.(t) ?? false);
    const fx = this.h.fx(owner);
    fx.ring(f.x, f.y, 26, 8, POISONS[1].color, 200, 3, 8);
    // Disintegrating + Paralyzing: the jerk throws a lump straight back.
    if (this.combo(owner, 0, 1)) this.spawnCrawler(owner, CRAWLER_FAST, Math.atan2(-v.y, -v.x));
    // Paralyzing + Purging: and turns your stomach, all the way round.
    if (this.combo(owner, 1, 2)) {
      this.paintRing(owner, f.x, f.y, CONVULSE_R);
      for (const t of this.h.targetsOf(owner)) {
        if (dist(f.x, f.y, t.x, t.y) > CONVULSE_R + this.h.bodyR(t)) continue;
        this.h.hit(owner, t, CONVULSE_DAMAGE, { source: f, sourceX: f.x, sourceY: f.y });
        this.h.addToxin(t, 2);
        this.h.noteHit(owner, t);
      }
    }
  }

  private updateCrawlers(time: number, delta: number): void {
    for (let i = this.crawlers.length - 1; i >= 0; i--) {
      const c = this.crawlers[i];
      const mum = this.h.fighter(c.owner);
      if (time - c.born > CRAWLER_LIFE_MS || !this.h.alive(mum)) { this.crawlers.splice(i, 1); continue; }
      const goal = c.home ? mum : this.nearest(c.owner, c.x, c.y);
      if (!goal) continue;
      c.ang = Math.atan2(goal.y - c.y, goal.x - c.x);
      c.x += Math.cos(c.ang) * c.speed * delta / 1000;
      c.y += Math.sin(c.ang) * c.speed * delta / 1000;
      if (dist(c.x, c.y, goal.x, goal.y) > this.h.bodyR(goal) + 6) continue;
      if (c.home) {
        this.crawlers.splice(i, 1);
        if (!this.h.isReplica(c.owner)) mum.heal(CRAWLER_HEAL);
        this.h.fx(c.owner).ring(mum.x, mum.y, 30, 8, POISONS[3].color, 260, 3, 8);
        continue;
      }
      this.h.addToxin(goal, CRAWLER_TOXIN);
      this.h.splat(c.owner, c.x, c.y, CRAWLER_POOL);
      // Disintegrating + Melting: it pulls itself together and comes home to be reabsorbed.
      if (this.combo(c.owner, 0, 3)) { c.home = true; c.born = time; c.speed = CRAWLER_FAST; } else this.crawlers.splice(i, 1);
    }
  }

  private nearest(owner: Owner, x: number, y: number): Fighter | null {
    let best: Fighter | null = null, bestD = Infinity;
    for (const t of this.h.targetsOf(owner)) {
      const d = dist(x, y, t.x, t.y);
      if (d < bestD) { bestD = d; best = t; }
    }
    return best;
  }

  // ── Shed Host (F+) ────────────────────────────────────────────────────

  /** Going under leaves a skin standing where you were. */
  leaveHost(owner: Owner): void {
    const f = this.h.fighter(owner), now = this.h.now;
    this.selves[owner].host = { x: f.x, y: f.y, born: now, until: now + HOST_MS, seed: Math.random() * 6 };
  }

  private watchHost(owner: Owner, host: Standin): void {
    if (this.h.isReplica(owner)) return;
    for (const child of this.h.projectiles.getChildren()) {
      const p = child as Projectile;
      if (!p.active || p.isHeal || p.isFromPlayer === (owner === 'player') || dist(p.x, p.y, host.x, host.y) > HOST_HIT_R) continue;
      p.setActive(false).setVisible(false);
      (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
      this.popHost(owner);
      return;
    }
    if (this.h.targetsOf(owner).some((t) => dist(t.x, t.y, host.x, host.y) < this.h.bodyR(t) + 12)) this.popHost(owner);
  }

  /** An area hit by `attacker` reached the skin. */
  notifyAoe(cx: number, cy: number, r: number, attacker: Owner): void {
    const owner: Owner = attacker === 'player' ? 'npc' : 'player';
    const host = this.selves[owner].host;
    if (host && !this.h.isReplica(owner) && dist(cx, cy, host.x, host.y) <= r + HOST_HIT_R) this.popHost(owner);
  }

  /** The skin bursts, and whoever burst it catches one of the four poisons at random. */
  private popHost(owner: Owner, relayed = false): void {
    const host = this.selves[owner].host;
    if (!host) return;
    this.selves[owner].host = null;
    this.h.splat(owner, host.x, host.y, HOST_POOL);
    const fx = this.h.fx(owner);
    fx.splash(host.x, host.y, 60, { droplets: 18, fizz: 5, depth: 8, tones: this.h.tones(owner) });
    if (relayed) return;
    this.send(owner, 'acid-host');
    const t = this.nearest(owner, host.x, host.y);
    if (!t) return;
    const on = this.running(t);
    const fresh = ([0, 1, 2, 3] as PoisonKind[]).filter((k) => !on[k]);
    this.h.applyPoison(owner, t, Phaser.Utils.Array.GetRandom(fresh.length > 0 ? fresh : [0, 1, 2, 3] as PoisonKind[]));
  }

  /** What a bot (or a husk) goes after while the player's skin is standing: the player, but over there. */
  decoyTarget(): Fighter | null {
    if (!this.selves.player.host) return null;
    if (this.decoy) return this.decoy;
    const sym = this;
    const real = this.h.player;
    const body = new Proxy(real.body as Phaser.Physics.Arcade.Body, {
      get(t, k) {
        if (k === 'velocity') return new Phaser.Math.Vector2(0, 0);
        const v = Reflect.get(t, k, t);
        return typeof v === 'function' ? () => undefined : v;
      },
      set() { return true; },
    });
    this.decoy = new Proxy(real, {
      get(t, k) {
        const host = sym.selves.player.host;
        if (host && k === 'x') return host.x;
        if (host && k === 'y') return host.y;
        if (k === 'isInvincible') return false;
        if (k === 'body') return body;
        if (k === 'takeDamage') return () => sym.popHost('player');
        return Reflect.get(t, k, t);
      },
      set() { return true; },
    });
    return this.decoy;
  }

  /** Invasion: a husk's blow aimed at the skin. True when the skin took it. */
  absorbDecoyHit(target: Fighter): boolean {
    if (!this.decoy || target !== this.decoy || !this.selves.player.host) return false;
    this.popHost('player');
    return true;
  }

  // ── Test Subject (mastery) ────────────────────────────────────────────

  /** Grow a sickly copy of the nearest enemy out of the acid nearest (x, y). */
  growSubject(owner: Owner, x: number, y: number): void {
    const f = this.h.fighter(owner), now = this.h.now;
    const b = this.h.bounds;
    const at = this.h.nearestAcid(owner, x, y, 420) ?? { x: f.x + 50, y: f.y };
    const real = this.nearest(owner, at.x, at.y);
    this.endSubject(owner);
    this.selves[owner].subject = {
      x: Phaser.Math.Clamp(at.x, b.x + 28, b.right - 28), y: Phaser.Math.Clamp(at.y, b.y + 28, b.bottom - 28),
      born: now, until: now + SUBJECT_MS, seed: Math.random() * 6, real, color: real?.element?.color ?? 0x8a9a7a, dosed: [0, 0, 0, 0],
    };
    const sub = this.selves[owner].subject!;
    this.h.fx(owner).gather(sub.x, sub.y, 60, 420, () => ({ x: sub.x, y: sub.y }), 5, this.h.tones(owner));
    this.h.fx(owner).ring(sub.x, sub.y, 10, 56, ACID.glow, 480, 5, 6);
  }

  private endSubject(owner: Owner): void {
    const sub = this.selves[owner].subject;
    if (!sub) return;
    this.selves[owner].subject = null;
    this.h.fx(owner).splash(sub.x, sub.y, 40, { droplets: 12, fizz: 4, depth: 6, tones: this.h.tones(owner) });
    this.h.paint(owner, sub.x, sub.y, 30);
  }

  /** Is that side's test subject inside this circle? */
  subjectIn(owner: Owner, x: number, y: number, r: number): boolean {
    const sub = this.selves[owner].subject;
    return !!sub && dist(x, y, sub.x, sub.y) <= r + SUBJECT_HIT_R;
  }

  subjectAt(owner: Owner): { x: number; y: number } | null { return this.selves[owner].subject; }

  /** What goes into the copy goes into the real one, for half as long. */
  doseSubject(owner: Owner, kind: PoisonKind): void {
    const sub = this.selves[owner].subject;
    if (!sub) return;
    sub.dosed[kind] = this.h.now + 4000;
    const fx = this.h.fx(owner);
    fx.ring(sub.x, sub.y, 8, 46, POISONS[kind].color, 380, 3.5, 8);
    const real = this.h.alive(sub.real) ? sub.real : this.nearest(owner, sub.x, sub.y);
    if (!real) return;
    fx.ring(real.x, real.y, 46, 8, POISONS[kind].color, 420, 3.5, 8);
    this.h.applyPoison(owner, real, kind, SUBJECT_DOSE);
  }

  // ── Bot reads ─────────────────────────────────────────────────────────

  /** An organ worth walking to. */
  organPoint(owner: Owner, maxDist: number): { x: number; y: number } | null {
    const f = this.h.fighter(owner);
    return this.organs.find((o) => o.owner === owner && dist(f.x, f.y, o.x, o.y) <= maxDist) ?? null;
  }

  // ── Online: what the venom's sim told us it did to our own fighter ────

  replayNet(id: string): boolean {
    const me = this.h.player;
    const [, what, a, b] = id.split('-');
    // In co-op the npc slot is a teammate: nothing of theirs happens to us.
    if (this.h.isInvasion) return ['chip', 'fit', 'twitch', 'vom'].includes(what);
    switch (what) {
      case 'chip': {
        const loss = Phaser.Math.Clamp(Math.round(Number(a) || 0), 0, CHUNK_MAX_HP_CAP);
        if (loss > 0 && this.h.alive(me)) me.reduceMaxHp(loss);
        this.flingGib('npc', me, b === '1');
        return true;
      }
      case 'twitch':
        this.of(me).warnUntil = this.h.now + FIT_WARN_MS;
        return true;
      case 'fit':
        if (this.h.alive(me)) this.seize('npc', me);
        return true;
      case 'vom':
        if (!this.h.alive(me)) return true;
        stripOneBuff(me);
        this.spew('npc', me, VOMIT_CODE[Number(a)] ?? 'cone', b === '1');
        return true;
      case 'organ': {
        const i = this.organs.findIndex((o) => o.owner === 'npc');
        if (i >= 0) this.eatFx(this.organs.splice(i, 1)[0]);
        return true;
      }
      case 'host':
        this.popHost('npc', true);
        return true;
      default:
        return false;
    }
  }

  // ── Drawing ───────────────────────────────────────────────────────────

  /** Under the fighters: zones, lumps, organs, and the bodies that are not really anyone. */
  drawFloor(g: Phaser.GameObjects.Graphics, time: number): void {
    const t = time / 1000;
    for (const z of this.zones) {
      const age = Phaser.Math.Clamp((time - z.born) / 220, 0, 1), left = Phaser.Math.Clamp((z.until - time) / 400, 0, 1);
      drawZone(g, z.kind, z.x, z.y, z.r, t, Math.min(age, left), z.kind === 2 ? Phaser.Math.Clamp((time - z.born) / HEAVE_SUCK_MS, 0, 1) : 0);
    }
    for (const gib of this.gibs) {
      const p = Phaser.Math.Clamp((time - gib.born) / 380, 0, 1);
      const a = Phaser.Math.Clamp((2600 - (time - gib.born)) / 600, 0, 1);
      drawGib(g, Phaser.Math.Linear(gib.x0, gib.x1, p), Phaser.Math.Linear(gib.y0, gib.y1, p) - Math.sin(p * Math.PI) * 26, gib.color, gib.seed, p, a);
    }
    for (const o of this.organs) drawOrgan(g, o.x, o.y, t, o.seed, Phaser.Math.Clamp((ORGAN_MS - (time - o.born)) / 800, 0, 1));
    for (const c of this.crawlers) drawCrawler(g, c.x, c.y, c.ang, t, c.seed, c.home);
    for (const owner of BOTH) {
      const s = this.selves[owner];
      if (s.host) {
        const e = this.nearest(owner, s.host.x, s.host.y);
        drawHost(g, this.h.col(owner), this.h.tones(owner), s.host.x, s.host.y, t, e ? Math.atan2(e.y - s.host.y, e.x - s.host.x) : 0, Phaser.Math.Clamp((s.host.until - time) / 500, 0, 1));
      }
      if (s.subject) {
        const grow = Phaser.Math.Clamp((time - s.subject.born) / 420, 0, 1), left = Phaser.Math.Clamp((s.subject.until - time) / 700, 0, 1);
        drawSubject(g, this.h.col(owner), this.h.tones(owner), s.subject.x, s.subject.y, s.subject.color, t, grow, left, s.subject.dosed.map((u) => time < u));
      }
    }
  }

  /** Over a body: what it is suffering from. */
  drawOn(g: Phaser.GameObjects.Graphics, f: Fighter, time: number): void {
    // Goo form (Click+): the venom does it to itself, so the rig fades under the same goo.
    for (const owner of BOTH) {
      if (f === this.h.fighter(owner) && this.boon(owner, 3)) drawGoo(g, f.x, f.y, this.h.col(owner)(this.h.tones(owner).live), time / 1000, this.faceOf(f), f.alpha);
    }
    const [rot, para, purge, melt] = this.running(f);
    const s = this.sick.get(f);
    const fit = !!s && time < s.fitUntil, warn = !!s && time < s.warnUntil;
    if (!rot && !para && !purge && !melt && !fit && !warn && !(s && s.mire > 0)) return;
    drawSick(g, f.x, f.y, time / 1000, {
      rot, para, purge, melt, fit, warn, eaten: s && s.baseMax > 0 ? s.taken / (s.baseMax * CHUNK_TOTAL_FRAC) : 0,
      mire: s?.mire ?? 0, color: f.element?.color ?? 0x8a9a7a, face: this.faceOf(f),
    });
  }
}
