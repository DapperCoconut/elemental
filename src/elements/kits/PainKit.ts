import Phaser from 'phaser';
import { splashOf, type Fighter } from '../../entities/Fighter';
import { BodySection } from '../../entities/BodySection';
import { Projectile } from '../../combat/Projectile';
import type { FloorHazard } from '../../combat/FloorHazards';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { sugarElement } from '../sugar';
import {
  PN, PainAvatar, crackle, drawBuried, drawFistAura, drawPainBar, drawWave, hash01, redBolt,
} from './PainVisuals';

const BOTH: Owner[] = ['player', 'npc'];
type ColorFn = (base: number) => number;

export const PAIN_ELEMENT_ID = 'sugar';
export const PAIN_ID = {
  click: 'pain-bout',
  e: 'pain-barrage',
  r: 'pain-torture',
  f: 'pain-shoulder',
  q: 'pain-stand',
};
export const PAIN_AMPLIFIER_ID = 'pain-amplifier';

// ── Passive: Pain Store ───────────────────────────────────────────────────────
const PAIN_MAX = 100;
/** E+ */
const PAIN_MAX_UP = 200;

// ── Click: Bout ───────────────────────────────────────────────────────────────
const FIST_SPEED = 620;
const FIST_RANGE = 430;
const FIST_SPREAD = Phaser.Math.DegToRad(2);
/** At full health, and how much more at none. */
const FIST_DMG = 7;
const FIST_DMG_LOW = 10;
const FIST_CD = 460;
/** Click+: the share of the cooldown gone at no health. */
const DESPERATION_RATE = 0.5;
/** Click+: a fist this close to an enemy shot punches it. */
const PUNCH_SHOT_R = 24;
const PUNCHED_CUT = 0.25;

// ── E: Barrage ────────────────────────────────────────────────────────────────
const BARRAGE_BASE = 3;
const BARRAGE_PER_PAIN = 0.2;
const BARRAGE_GAP = 55;
const BARRAGE_DMG = 3;
const BARRAGE_SPREAD = Phaser.Math.DegToRad(13);
const BARRAGE_RANGE = 340;
const BARRAGE_SPEED = 700;
const BARRAGE_WALK = 0.7;
/** E+: a Barrage that burned this much pain ends in a sucker punch. */
const SUCKER_AT = 50;
const SUCKER_DMG = 22;
const SUCKER_SPEED = 820;
const SUCKER_RANGE = 460;
const SUCKER_WIND = 220;
const SUCKER_KNOCK = 560;

// ── R: Torture ────────────────────────────────────────────────────────────────
const TAP_DMG = 25;
const TAP_PAIN = 50;
/** R held this long is a hold, not a tap. */
const HOLD_AFTER = 220;
const FRENZY_GAP = 180;
const FRENZY_DMG = 5;
const FRENZY_PAIN = 13;
const FRENZY_WALK = 0.45;
// R+: the scream.
const SCREAM_R = 130;
const SCREAM_R_MAX = 260;
const BIG_SCREAM_MULT = 1.5;
const BIG_SCREAM_MIN = 40;
const BOOST_MS = 8000;
const BOOST_POWER = 1.35;
const BOOST_SPEED = 1.3;

// ── F: Shoulder Check ─────────────────────────────────────────────────────────
const DASH_SPEED = 430;
const DASH_MS = 720;
const DASH_HIT_R = 26;
const DASH_DMG = 14;
const DASH_KNOCK = 540;
/** Shots within this of straight ahead break on the shoulder. */
const DASH_GUARD = 1.35;
const KNOCK_MS = 240;
const COMBO_MS = 4000;
const LEAP_COST = 25;
const LEAP_MS = 380;
const SLAM_R = 78;
const SLAM_DMG = 22;
// F+: Combo King.
const GRAB_COST = 35;
const GRAB_WINDOW = 3000;
const GRAB_SPEED = 1000;
const GRAB_REACH = 80;
const THROW_MAX = 400;
const THROW_MS = 460;
const THROW_DMG = 14;
const BURY_MS = 3000;

// ── Q: Final Stand ────────────────────────────────────────────────────────────
const STAND_MS = 5000;
/** Nothing lands for this long after coming back. */
const REVIVE_GHOST_MS = 600;
/** Q+ */
const DAMNATION_HP = 50;

// ── Mastery ───────────────────────────────────────────────────────────────────
const ENDURE_MS = 3000;
const ENDURE_CAP = 50;
const RESIST_MAX = 0.33;
const RESIST_FULL_AT = 200;
const AMP_CD = 14000;
const WAVE_SPEED = 640;
const WAVE_RANGE = 360;
const WAVE_HALF_0 = 34;
const WAVE_HALF_1 = 78;
const WAVE_DMG = 6;
const AMP_MS = 8000;
const AMP_DMG = 14;
const AMP_SHARE = 0.4;
const AMP_DMG_MAX = 90;
const AMP_R = 74;

// ── Focuses ───────────────────────────────────────────────────────────────────
/** Onslaught: the whole bar in one Barrage, and what lands puts a little back. */
const ONSLAUGHT_BACK = 2;
const ONSLAUGHT_BOUT = 0.7;
/** Grudge: health spent on Torture rides the next Bout. */
const GRUDGE_MAX = 40;
const GRUDGE_BIG = 20;
const GRUDGE_FOOT = 0.7;
/** Pile Driver: slam after slam. */
const PILE_SLAMS = 3;
const PILE_COST = 15;
const PILE_PER_PAIN = 0.1;
const PILE_TORTURE = 0.7;

const SYNC_MS = 200;

export interface PainArenaApi extends KitArenaApi {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
  /** Everything harmful that side has on the floor. */
  floorHazards(owner: Owner): FloorHazard[];
}

interface Pt { x: number; y: number }
interface Fist { owner: Owner; left: number; heavy: boolean; scale: number; seen: Set<Projectile> }
interface Barrage { left: number; nextAt: number; sucker: boolean }
interface Leap { kind: 'slam' | 'grab'; target: Fighter; start: number; ms: number; slams?: number }
interface Combo { stage: 'leap' | 'grab'; target: Fighter; until: number; ms: number; slams?: number }
interface Side {
  pain: number;
  sentPain: number;
  sentAt: number;
  /** Punches thrown: seeds the crooked aim the same on both machines. */
  punches: number;
  barrage: Barrage | null;
  rDownAt: number;
  /** The next R cast is a hold (set just before it, on both machines). */
  holdCast: boolean;
  frenzy: { nextAt: number; dealt: number } | null;
  /** Self-harm in progress right now: a death here is Torture's. */
  selfDealt: number;
  dash: { ang: number; until: number } | null;
  leap: Leap | null;
  combo: Combo | null;
  standUntil: number;
  damned: boolean;
  ghostUntil: number;
  boostUntil: number;
  endureFrom: number;
  endured: number;
  ampReadyAt: number;
  stabAt: number;
  /** Grudge: extra damage on the next Bout. */
  grudge: number;
}
function makeSide(): Side {
  return {
    pain: 0, sentPain: 0, sentAt: 0, punches: 0, barrage: null, rDownAt: 0, holdCast: false, frenzy: null, selfDealt: 0,
    dash: null, leap: null, combo: null, standUntil: 0, damned: false, ghostUntil: 0, boostUntil: 0,
    endureFrom: -99999, endured: 0, ampReadyAt: 0, stabAt: -99999, grudge: 0,
  };
}
interface Shove { vx: number; vy: number; until: number }
interface Flight { by: Owner; x0: number; y0: number; x1: number; y1: number; start: number; ms: number }
interface Buried { by: Owner; x: number; y: number; start: number; until: number; seed: number; ticks: Map<object, number> }
interface Wave { owner: Owner; x: number; y: number; ang: number; gone: number; hit: Set<Fighter> }
interface Implant { by: Owner; start: number; until: number; taken: number; last: number }
interface Fx {
  kind: 'hit' | 'fizzle' | 'stab' | 'scream' | 'slam' | 'revive' | 'block' | 'blast';
  owner: Owner; x: number; y: number; ang: number; r: number; born: number; ms: number;
}

/**
 * Pain (element id `sugar`) — a battered red boxer whose fuel is what has been done to him.
 *
 * - **Pain Store** (passive): health lost becomes pain, up to 100 (200 with E+). `Fighter.painFilter`
 *   sees each hit as it reaches the health, on the machine that owns the body.
 * - **Bout** (click): a fist that hits harder the less health he has. Click+ punches faster as he
 *   falls, and fists knock a quarter of the damage off enemy shots they pass.
 * - **Barrage** (E): burns half the pain for a flurry; E+ ends a big one with a sucker punch.
 * - **Torture** (R): tap for one stab, hold to keep going at a better rate. R+ screams the damage
 *   back at everyone near, and over the whole arena if it killed him and he came back.
 * - **Shoulder Check** (F): a dash that breaks shots; hit, then F again leaps and slams; F+ adds a
 *   third press that throws the enemy into the ground, where their own traps hurt them.
 * - **Final Stand** (Q): die inside 5s and get up with health equal to the pain bar. Q+ also
 *   refuses one death a match while Q is charged.
 * - **Mastery**: Endure (50 damage per 3s, resistance from pain) and Pain Amplifier (a wave that
 *   plants a charge fed by the damage its victim takes).
 *
 * Every cooldown but the Amplifier's is the Fighter's own. Online, relays are `pn-`: `p:n` pain,
 * `hd` the next R is a hold, `he` it ended, `rv:big` revived, `sc:dmg:big` scream, `kb:ang:v`
 * shove you, `lp:g|s` a leap at you, `sl:x:y` its slam, `tw:x:y` thrown there and buried, `de` the
 * dash ended, `am:ang` the wave, `im` it planted a charge on you, `bm:x:y` that went off, `bp:n`
 * pain from a shot of ours that you had punched.
 */
export class PainKit implements KitModule {
  readonly id = PAIN_ELEMENT_ID;
  private api: PainArenaApi;
  private avatars: Record<Owner, BaseAvatar | null> = { player: null, npc: null };
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private uiGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private fists = new Map<Projectile, Fist>();
  /** Enemy shots a fist has struck, and the pain the cut damage is still worth. */
  private punched = new Map<Projectile, number>();
  private waves: Wave[] = [];
  private implants = new Map<Fighter, Implant>();
  private shoves = new Map<Fighter, Shove>();
  private flights = new Map<Fighter, Flight>();
  private buried = new Map<Fighter, Buried>();
  private fx: Fx[] = [];
  private filters = new Map<Fighter, (amount: number, self: boolean) => number>();
  private defiers = new Map<Fighter, { fn: () => boolean; prev: (() => boolean) | null }>();
  private scaler: ((x: number, y: number) => number) | null = null;
  private fLabel = '';

  constructor(api: PainArenaApi) {
    this.api = api;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private root(f: Fighter): Fighter { return f instanceof BodySection ? f.owner : f; }
  private immovable(f: Fighter): boolean { return f.knockbackImmune || f.unstoppable; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }
  private col(owner: Owner): ColorFn { return (base) => this.api.color(owner, base); }
  private up(owner: Owner, slot: string): boolean { return this.api.hasUpgrade(owner, slot); }

  private focus(owner: Owner, name: 'onslaught' | 'grudge' | 'piledriver'): boolean { return this.api.hasFocus(owner, `sugar-${name}`); }
  private footMult(owner: Owner): number { return this.focus(owner, 'grudge') ? GRUDGE_FOOT : 1; }

  isPain(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return (owner === 'player' ? this.api.elementId : this.api.npcElementId) === PAIN_ELEMENT_ID;
  }

  private mastered(owner: Owner): boolean {
    return this.isPain(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn());
  }

  /** The slot Pain Amplifier is bound over, or null. */
  ampSlot(owner: Owner): string | null {
    if (!this.mastered(owner)) return null;
    for (const s of ['r', 'f', 'q']) {
      if ((owner === 'player' ? this.api.masteryBind(s) : this.api.npcMasteryBind(s)) === PAIN_AMPLIFIER_ID) return s;
    }
    return null;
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

  private nearest(owner: Owner, x: number, y: number, max = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bd = max;
    for (const f of this.targetsOf(owner)) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }
  private shake(owner: Owner, ms: number, k: number): void {
    if (owner === 'player' || !this.api.isInvasion) this.api.scene.cameras.main.shake(ms, k);
  }
  private addFx(kind: Fx['kind'], owner: Owner, x: number, y: number, o: Partial<Fx> = {}): void {
    this.fx.push({ kind, owner, x, y, ang: 0, r: 30, born: this.now, ms: 300, ...o });
  }
  private record(owner: Owner, key: string, n = 1): void {
    if (owner === 'player' && this.isPain('player')) this.api.addMasteryStat(key, n);
  }

  private aimPoint(owner: Owner): Pt {
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const f = this.fighter(owner);
    const t = this.nearest(owner, f.x, f.y);
    return t ?? { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }
  private aimAngle(owner: Owner): number {
    const f = this.fighter(owner);
    const p = this.aimPoint(owner);
    return Math.atan2(p.y - f.y, p.x - f.x);
  }
  private clamp(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  // ── Passive: Pain Store, and the mastery's Endure ──────────────────────────

  painMax(owner: Owner): number { return this.up(owner, 'e') ? PAIN_MAX_UP : PAIN_MAX; }
  painOf(owner: Owner): number { return this.side(owner).pain; }
  private missing(owner: Owner): number {
    const f = this.fighter(owner);
    return 1 - Phaser.Math.Clamp(f.hp / Math.max(1, f.maxHp), 0, 1);
  }
  private power(owner: Owner): number { return this.now < this.side(owner).boostUntil ? BOOST_POWER : 1; }

  private gainPain(owner: Owner, amount: number): void {
    const s = this.side(owner);
    s.pain = Math.min(this.painMax(owner), s.pain + Math.max(0, amount));
  }

  /** Pain is only ever decided by the machine that owns the body; tell the other one. */
  private syncPain(force = false): void {
    if (!this.online || !this.isPain('player')) return;
    const s = this.side('player');
    if (Math.round(s.pain) === s.sentPain || (!force && this.now - s.sentAt < SYNC_MS)) return;
    s.sentPain = Math.round(s.pain);
    s.sentAt = this.now;
    this.send(`pn-p:${s.sentPain}`);
  }

  /** A hit about to reach `owner`'s health. Returns what gets through. */
  private onHit(owner: Owner, amount: number, self: boolean): number {
    const s = this.side(owner);
    if (!this.isPain(owner)) return amount;
    this.gainPain(owner, amount);
    const av = this.avatars[owner];
    if (av instanceof PainAvatar) av.jolt = 1;
    if (self || !this.mastered(owner)) return amount;
    if (this.now - s.endureFrom >= ENDURE_MS) { s.endureFrom = this.now; s.endured = 0; }
    const through = Math.min(amount, Math.max(0, ENDURE_CAP - s.endured));
    s.endured += through;
    return through;
  }

  /** 0..1: how much of this 3s window's 50 damage is used up. */
  private endureUsed(owner: Owner): number {
    const s = this.side(owner);
    return this.now - s.endureFrom < ENDURE_MS ? s.endured / ENDURE_CAP : 0;
  }

  /** The fighter-side hooks: the hit filter, resistance, the revive's ghost, the death refusal. */
  private installHooks(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!f) continue;
      const s = this.side(owner);
      const mine = this.isPain(owner) && this.owns(f);
      let filter = this.filters.get(f);
      if (mine) {
        if (!filter) { filter = (n, self) => this.onHit(owner, n, self); this.filters.set(f, filter); }
        f.painFilter = filter;
        f.painIncomingMult = this.mastered(owner) ? 1 - RESIST_MAX * Math.min(1, s.pain / RESIST_FULL_AT) : 1;
        f.painGhost = this.now < s.ghostUntil;
      } else if (filter) {
        this.filters.delete(f);
        if (f.painFilter === filter) f.painFilter = null;
        f.painIncomingMult = 1;
        f.painGhost = false;
      }
      this.setDefier(f, owner, mine && (this.standing(owner) || this.damnationReady(owner)));
    }
  }

  /** Ours is only in place while a death would be refused, so charms and mutations keep theirs. */
  private setDefier(f: Fighter, owner: Owner, want: boolean): void {
    const d = this.defiers.get(f);
    if (want && !d) {
      const prev = f.deathDefier;
      const fn = (): boolean => this.refuseDeath(owner) || (prev?.() ?? false);
      this.defiers.set(f, { fn, prev });
      f.deathDefier = fn;
    } else if (!want && d) {
      this.defiers.delete(f);
      if (f.deathDefier === d.fn) f.deathDefier = d.prev;
    }
  }

  // ── Fists ──────────────────────────────────────────────────────────────────

  private throwFist(
    owner: Owner, ang: number, dmg: number, speed: number, range: number, heavy = false, onHit?: (t: Fighter) => void,
  ): void {
    const f = this.fighter(owner);
    const scale = heavy ? 1.7 : 1;
    const p = new Projectile(this.api.scene, f.x + Math.cos(ang) * 26, f.y + Math.sin(ang) * 26, 'proj-pain-fist',
      Math.max(1, Math.round(dmg * this.power(owner))), owner === 'player');
    this.api.projectiles.add(p);
    p.setScale(scale).setTint(this.api.color(owner, 0xffffff)).setRotation(ang);
    if (Math.cos(ang) < 0) p.setFlipY(true);
    p.launch(Math.cos(ang) * speed, Math.sin(ang) * speed);
    p.hitOverride = (t) => {
      const hit = t as Fighter;
      this.addFx('hit', owner, p.x, p.y, { ang, r: heavy ? 34 : 16, ms: heavy ? 320 : 200 });
      onHit?.(hit);
      return false;
    };
    this.fists.set(p, { owner, left: range, heavy, scale, seen: new Set() });
    this.avatars[owner]?.play('punch', ang, heavy ? 340 : 150);
  }

  /** The same crooked aim on both machines: counted, not random. Mirrored on the replica. */
  private crooked(owner: Owner, spread: number): number {
    const k = (hash01(++this.side(owner).punches) - 0.5) * 2 * spread;
    return owner === 'npc' && this.online ? -k : k;
  }

  doClick(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    const miss = this.missing(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x) + this.crooked(owner, FIST_SPREAD);
    const extra = s.grudge;
    s.grudge = 0;
    this.throwFist(owner, ang, (FIST_DMG + FIST_DMG_LOW * miss) * (this.focus(owner, 'onslaught') ? ONSLAUGHT_BOUT : 1) + extra, FIST_SPEED, FIST_RANGE, extra >= GRUDGE_BIG);
    if (this.up(owner, 'click')) f.reduceCooldown(PAIN_ID.click, FIST_CD * DESPERATION_RATE * miss);
    this.sfx(owner, 'whoosh', f.x, 1.3 + miss * 0.4, 0.4);
  }

  private tickFists(dt: number): void {
    for (const [p, i] of this.fists) {
      if (!p.active) { this.fists.delete(p); continue; }
      const v = (p.body as Phaser.Physics.Arcade.Body).velocity;
      i.left -= Math.hypot(v.x, v.y) * dt;
      if (i.left <= 0) {
        this.addFx('fizzle', i.owner, p.x, p.y, { r: 14 * i.scale, ms: 220 });
        this.stopShot(p);
        this.fists.delete(p);
        continue;
      }
      if (this.up(i.owner, 'click')) this.punchShots(p, i);
    }
    for (const p of this.punched.keys()) if (!p.active) this.punched.delete(p);
  }

  /** Click+: a fist meeting an enemy shot knocks 25% off it. Runs on both machines' copies. */
  private punchShots(p: Projectile, i: Fist): void {
    for (const o of this.api.projectiles.getChildren() as Projectile[]) {
      if (!o.active || o.isFromPlayer === p.isFromPlayer || o.isHeal || o.damage <= 0 || i.seen.has(o) || this.fists.has(o)) continue;
      if (Math.hypot(o.x - p.x, o.y - p.y) > PUNCH_SHOT_R * i.scale) continue;
      i.seen.add(o);
      if (this.punched.has(o)) continue;
      const cut = o.damage * PUNCHED_CUT;
      o.damage -= cut;
      this.punched.set(o, cut);
      this.addFx('block', i.owner, o.x, o.y, { r: 18, ms: 220, ang: p.rotation });
      this.sfx(i.owner, 'zap', o.x, 1.4, 0.35);
    }
  }

  private stopShot(p: Projectile): void {
    p.setActive(false).setVisible(false);
    (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
  }

  // ── E: Barrage ─────────────────────────────────────────────────────────────

  doE(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const burned = this.focus(owner, 'onslaught') ? s.pain : s.pain / 2;
    s.pain -= burned;
    s.barrage = {
      left: Math.round(BARRAGE_BASE + burned * (this.focus(owner, 'piledriver') ? PILE_PER_PAIN : BARRAGE_PER_PAIN)), nextAt: this.now,
      sucker: this.up(owner, 'e') && burned >= SUCKER_AT,
    };
    this.sfx(owner, 'roar', f.x, 1.5, 0.35);
  }

  private tickBarrage(owner: Owner): void {
    const s = this.side(owner);
    const b = s.barrage;
    if (!b) return;
    const f = this.fighter(owner);
    if (!this.isPain(owner) || !this.alive(f)) { s.barrage = null; return; }
    while (b.left > 0 && this.now >= b.nextAt) {
      b.left--;
      b.nextAt += BARRAGE_GAP;
      const ang = this.aimAngle(owner) + this.crooked(owner, BARRAGE_SPREAD);
      this.throwFist(owner, ang, BARRAGE_DMG, BARRAGE_SPEED, BARRAGE_RANGE, false, () => {
        this.record(owner, 'barrageHits');
        if (this.focus(owner, 'onslaught') && this.simulates(owner)) this.gainPain(owner, ONSLAUGHT_BACK);
      });
      this.sfx(owner, 'whoosh', f.x, 1.7, 0.22);
      if (b.left === 0) b.nextAt = this.now + SUCKER_WIND;
    }
    if (b.left > 0 || (b.sucker && this.now < b.nextAt)) return;
    s.barrage = null;
    if (!b.sucker) return;
    const ang = this.aimAngle(owner);
    this.throwFist(owner, ang, SUCKER_DMG, SUCKER_SPEED, SUCKER_RANGE, true, (t) => {
      this.knock(owner, this.root(t), ang, SUCKER_KNOCK);
      this.sfx(owner, 'hit-heavy', t.x, 0.8, 0.9);
      this.shake(owner, 140, 0.007);
    });
    this.sfx(owner, 'thunder', f.x, 1.5, 0.4);
  }

  // ── R: Torture ─────────────────────────────────────────────────────────────

  doR(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) { s.holdCast = false; return; }
    if (s.holdCast) {
      s.holdCast = false;
      s.frenzy = { nextAt: this.now, dealt: 0 };
      return;
    }
    this.stab(owner, TAP_DMG, TAP_PAIN, TAP_DMG);
    // Dying and coming back already screamed.
    if (this.alive(f) && this.now >= s.ghostUntil && this.up(owner, 'r')) this.scream(owner, TAP_DMG, false);
  }

  /** One stab. `total` is everything this Torture has cost him so far, this stab included. */
  private stab(owner: Owner, dmg: number, pain: number, total: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.stabAt = this.now;
    this.addFx('stab', owner, f.x + (Math.random() - 0.5) * 12, f.y + 4 + (Math.random() - 0.5) * 8, { r: 14 + dmg * 0.5, ms: 260 });
    this.sfx(owner, 'stab', f.x, dmg > 10 ? 0.9 : 1.3, dmg > 10 ? 0.7 : 0.4);
    if (this.focus(owner, 'grudge') && !f.selfDamageImmune) s.grudge = Math.min(GRUDGE_MAX, s.grudge + dmg);
    if (!this.owns(f) || !this.simulates(owner) || f.selfDamageImmune) return;
    this.gainPain(owner, pain * (this.focus(owner, 'piledriver') ? PILE_TORTURE : 1));
    this.record(owner, 'selfDamage', dmg);
    s.selfDealt = total;
    f.applySelfDamage(dmg);
    s.selfDealt = 0;
  }

  private tickFrenzy(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    while (s.frenzy && this.now >= s.frenzy.nextAt) {
      if (!this.isPain(owner) || !this.alive(f)) { s.frenzy = null; return; }
      s.frenzy.nextAt += FRENZY_GAP;
      s.frenzy.dealt += FRENZY_DMG;
      this.stab(owner, FRENZY_DMG, FRENZY_PAIN, s.frenzy.dealt);
    }
  }

  /** Let go of R. */
  private endFrenzy(owner: Owner): void {
    const s = this.side(owner);
    const z = s.frenzy;
    if (!z) return;
    s.frenzy = null;
    if (!this.simulates(owner)) return;
    if (owner === 'player') this.send('pn-he');
    if (this.up(owner, 'r') && z.dealt > 0) this.scream(owner, z.dealt, false);
  }

  /** R+: everything he did to himself, screamed at whoever is near (or, `big`, everyone). */
  private scream(owner: Owner, dmg: number, big: boolean): void {
    const f = this.fighter(owner);
    const x = f.x, y = f.y;
    this.screamFx(owner, dmg, big);
    if (!this.simulates(owner)) return;
    if (owner === 'player') this.send(`pn-sc:${Math.round(dmg)}:${big ? 1 : 0}`);
    const r = big ? Math.hypot(this.api.width, this.api.height) : this.screamR(owner, dmg);
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) <= r + this.bodyR(t) * 0.5) this.hurt(owner, t, dmg, x, y, { aoe: true });
    }
    this.api.notifyAoe(x, y, r, owner, dmg);
  }
  private screamR(owner: Owner, dmg: number): number {
    return splashOf(this.fighter(owner), Math.min(SCREAM_R_MAX, SCREAM_R + dmg));
  }
  private screamFx(owner: Owner, dmg: number, big: boolean): void {
    const f = this.fighter(owner);
    this.addFx('scream', owner, f.x, f.y, { r: big ? 760 : this.screamR(owner, dmg), ms: big ? 900 : 480 });
    this.avatars[owner]?.play('flex');
    this.sfx(owner, 'screech', f.x, big ? 0.7 : 1.1, big ? 1 : 0.6);
    if (big) this.sfx(owner, 'roar', f.x, 0.8, 0.9);
    this.shake(owner, big ? 520 : 180, big ? 0.016 : 0.006);
  }

  // ── F: Shoulder Check ──────────────────────────────────────────────────────

  private busy(owner: Owner): boolean {
    const s = this.side(owner);
    return !!s.dash || !!s.leap || !!s.frenzy;
  }

  doF(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.combo = null;
    s.dash = { ang, until: this.now + DASH_MS };
    this.sfx(owner, 'dash', f.x, 0.8, 0.7);
    this.sfx(owner, 'electric-charge', f.x, 1.2, 0.35);
  }

  private endDash(owner: Owner): void {
    this.side(owner).dash = null;
    if (owner === 'player') this.send('pn-de');
  }

  private tickDash(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const d = s.dash;
    if (!d) return;
    const f = this.fighter(owner);
    if (!this.isPain(owner) || !this.alive(f)) { s.dash = null; return; }
    if (owner === 'npc' && this.owns(f)) {
      const p = this.clamp(f.x + Math.cos(d.ang) * DASH_SPEED * dt, f.y + Math.sin(d.ang) * DASH_SPEED * dt, 20);
      f.setPosition(p.x, p.y);
    }
    if (this.simulates(owner)) {
      const t = this.targetsOf(owner).find((e) => Math.hypot(e.x - f.x, e.y - f.y) < DASH_HIT_R + this.bodyR(e));
      if (t) {
        const body = this.root(t);
        this.hurt(owner, t, DASH_DMG * this.footMult(owner), f.x, f.y);
        this.knock(owner, body, d.ang, DASH_KNOCK);
        this.addFx('hit', owner, t.x, t.y, { ang: d.ang, r: 36, ms: 340 });
        this.sfx(owner, 'hit-heavy', t.x, 0.9, 0.8);
        this.shake(owner, 120, 0.006);
        s.combo = { stage: 'leap', target: body, until: this.now + COMBO_MS, ms: COMBO_MS, slams: this.focus(owner, 'piledriver') ? PILE_SLAMS : 1 };
        this.endDash(owner);
        return;
      }
    }
    if (this.now >= d.until) this.endDash(owner);
  }

  /** What F does right now instead of a dash, or null. */
  comboOf(owner: Owner): Combo | null {
    const s = this.side(owner);
    const c = s.combo;
    return c && this.now < c.until && this.alive(c.target) && !s.leap ? c : null;
  }
  private comboCost(owner: Owner, c: Combo): number {
    return c.stage === 'grab' ? GRAB_COST : this.focus(owner, 'piledriver') ? PILE_COST : LEAP_COST;
  }
  comboReady(owner: Owner): boolean {
    const c = this.comboOf(owner);
    return !!c && !this.busy(owner) && this.side(owner).pain >= this.comboCost(owner, c);
  }

  /** F again: leap at them and slam, or (F+, after the slam) rush in and grab. */
  recastF(owner: Owner): boolean {
    const c = this.comboOf(owner);
    if (!c || !this.comboReady(owner)) return false;
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.pain -= this.comboCost(owner, c);
    s.combo = null;
    const grab = c.stage === 'grab';
    const dist = Math.hypot(c.target.x - f.x, c.target.y - f.y);
    this.startLeap(owner, c.target, grab, grab ? Phaser.Math.Clamp(dist / GRAB_SPEED * 1000, 90, 600) : LEAP_MS, c.slams);
    if (owner === 'player' && this.root(c.target) === this.api.npc) this.send(`pn-lp:${grab ? 'g' : 's'}`);
    return true;
  }

  private startLeap(owner: Owner, target: Fighter, grab: boolean, ms: number, slams = 1): void {
    this.side(owner).leap = { kind: grab ? 'grab' : 'slam', target, start: this.now, ms, slams };
    this.sfx(owner, grab ? 'dash' : 'jump', this.fighter(owner).x, grab ? 1.3 : 0.9, 0.7);
  }

  private leapVelocity(owner: Owner): { vx: number; vy: number } | null {
    const l = this.side(owner).leap;
    if (!l) return null;
    const f = this.fighter(owner);
    const left = Math.max(0.016, (l.start + l.ms - this.now) / 1000);
    const a = Math.atan2(l.target.y - f.y, l.target.x - f.x);
    const gap = l.kind === 'grab' ? 34 : 14;
    const d = Math.max(0, Math.hypot(l.target.x - f.x, l.target.y - f.y) - gap);
    const v = Math.min(2600, d / left);
    return { vx: Math.cos(a) * v, vy: Math.sin(a) * v };
  }

  private tickLeap(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const l = s.leap;
    if (!l) return;
    const f = this.fighter(owner);
    if (!this.isPain(owner) || !this.alive(f)) { s.leap = null; return; }
    if (owner === 'npc' && this.owns(f)) {
      const v = this.leapVelocity(owner)!;
      const p = this.clamp(f.x + v.vx * dt, f.y + v.vy * dt, 20);
      f.setPosition(p.x, p.y);
    }
    if (this.now < l.start + l.ms) return;
    s.leap = null;
    if (!this.simulates(owner)) return;
    if (l.kind === 'slam') this.slam(owner, l.target, (l.slams ?? 1) - 1);
    else if (this.alive(l.target) && Math.hypot(l.target.x - f.x, l.target.y - f.y) < GRAB_REACH + this.bodyR(l.target)) this.hurl(owner, l.target);
  }

  /** `left`: Leap Slams still owed after this one. */
  private slam(owner: Owner, target: Fighter, left = 0): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const r = splashOf(f, SLAM_R);
    let hit = false;
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - f.x, t.y - f.y) > r + this.bodyR(t) * 0.5) continue;
      this.hurt(owner, t, SLAM_DMG * this.footMult(owner), f.x, f.y, { aoe: true });
      hit = true;
    }
    this.api.notifyAoe(f.x, f.y, r, owner, SLAM_DMG * this.footMult(owner));
    if (hit) this.record(owner, 'slamHits');
    this.slamFx(owner, f.x, f.y);
    if (owner === 'player') this.send(`pn-sl:${Math.round(this.mx(f.x))}:${Math.round(f.y)}`);
    if (left > 0 && this.alive(target)) {
      s.combo = { stage: 'leap', target, until: this.now + COMBO_MS, ms: COMBO_MS, slams: left };
    } else if (this.up(owner, 'f') && this.alive(target)) {
      s.combo = { stage: 'grab', target, until: this.now + GRAB_WINDOW, ms: GRAB_WINDOW };
    }
  }

  private slamFx(owner: Owner, x: number, y: number): void {
    this.addFx('slam', owner, x, y, { r: splashOf(this.fighter(owner), SLAM_R), ms: 560 });
    this.avatars[owner]?.play('slam', Math.PI / 2, 260);
    this.sfx(owner, 'stone-slam', x, 1, 0.9);
    this.sfx(owner, 'zap', x, 0.7, 0.5);
    this.shake(owner, 180, 0.009);
  }

  // ── F+: Combo King ─────────────────────────────────────────────────────────

  /** Throw `t` in an arc to the cursor (the bot: onto their own traps when it can). */
  private hurl(owner: Owner, t: Fighter): void {
    const f = this.fighter(owner);
    if (this.immovable(t)) { this.hurt(owner, t, THROW_DMG, f.x, f.y); return; }
    const want = owner === 'player' ? this.aimPoint(owner) : this.npcThrowSpot(t);
    const a = Math.atan2(want.y - f.y, want.x - f.x);
    const d = Math.min(THROW_MAX, Math.hypot(want.x - f.x, want.y - f.y));
    const p = this.clamp(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 30);
    this.avatars[owner]?.play('sweep', a);
    this.fly(owner, t, p.x, p.y);
    if (owner === 'player' && t === this.api.npc) this.send(`pn-tw:${Math.round(this.mx(p.x))}:${Math.round(p.y)}`);
  }

  private fly(by: Owner, t: Fighter, x: number, y: number): void {
    this.shoves.delete(t);
    this.buried.delete(t);
    this.flights.set(t, { by, x0: t.x, y0: t.y, x1: x, y1: y, start: this.now, ms: THROW_MS });
    this.sfx(by, 'grapple', t.x, 1.1, 0.6);
    this.sfx(by, 'whoosh', t.x, 0.7, 0.7);
  }

  private tickFlights(): void {
    for (const [t, l] of this.flights) {
      if (!this.alive(t)) { this.flights.delete(t); continue; }
      const p = Math.min(1, (this.now - l.start) / l.ms);
      if (this.owns(t)) this.place(t, l.x0 + (l.x1 - l.x0) * p, l.y0 + (l.y1 - l.y0) * p);
      if (p < 1) continue;
      this.flights.delete(t);
      this.buried.set(t, { by: l.by, x: l.x1, y: l.y1, start: this.now, until: this.now + BURY_MS, seed: Math.floor(l.x1 * 7 + l.y1), ticks: new Map() });
      this.stun(t, BURY_MS);
      this.hurt(l.by, t, THROW_DMG, l.x1, l.y1);
      this.addFx('slam', l.by, l.x1, l.y1, { r: 56, ms: 460 });
      this.sfx(l.by, 'quake', l.x1, 1.2, 0.7);
      this.shake(l.by, 180, 0.009);
    }
  }

  private tickBuried(): void {
    for (const [t, b] of this.buried) {
      if (!this.alive(t) || this.now >= b.until || t.unstoppable) { this.buried.delete(t); continue; }
      if (this.owns(t)) this.place(t, b.x, b.y);
      // Their own traps, fires and puddles, wherever they lie on this patch of floor.
      if (!this.simulates(b.by) || this.api.isInvasion) continue;
      const victim: Owner = t === this.api.player ? 'player' : 'npc';
      for (const h of this.api.floorHazards(victim)) {
        if (Math.hypot(h.x - b.x, h.y - b.y) > h.r + this.bodyR(t) * 0.7) continue;
        if (this.now < (b.ticks.get(h.key) ?? 0)) continue;
        b.ticks.set(h.key, h.everyMs > 0 ? this.now + h.everyMs : Infinity);
        this.hurt(b.by, t, h.dmg, h.x, h.y, { dot: h.everyMs > 0, plain: true });
        if (h.everyMs > 0) continue;
        this.addFx('hit', b.by, h.x, h.y, { r: 30, ms: 320 });
        this.sfx(b.by, 'trap-snap', h.x, 1, 0.8);
        h.spend(b.by);
      }
    }
  }

  private place(t: Fighter, x: number, y: number): void {
    t.setPosition(x, y);
    (t.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
  }

  // ── Damage + victim states ─────────────────────────────────────────────────

  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, o: { aoe?: boolean; dot?: boolean; plain?: boolean } = {}): void {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return;
    t.lastDamageOwner = owner;
    t.takeDamage(Math.max(1, Math.round(base * (o.plain ? 1 : this.power(owner)))), {
      source: this.fighter(owner), sourceX: x, sourceY: y, aoe: o.aoe, dot: o.dot,
    });
  }

  private stun(t: Fighter, ms: number): void {
    if (t.unstoppable || !this.owns(t)) return;
    t.stunnedUntil = Math.max(t.stunnedUntil, Date.now() + ms);
    t.applyDisarm(ms);
    if (t !== this.api.player) t.earthStunnedUntil = Math.max(t.earthStunnedUntil, this.now + ms);
  }

  private knock(by: Owner, t: Fighter, ang: number, v: number, relayed = false): void {
    if (this.immovable(t) || this.flights.has(t) || this.buried.has(t)) return;
    if (!this.owns(t)) {
      // Their sim flies its own body.
      if (this.simulates(by) && !relayed) this.send(`pn-kb:${(Math.PI - ang).toFixed(3)}:${v}`);
      return;
    }
    if (!relayed && !this.simulates(by)) return;
    this.shoves.set(t, { vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, until: this.now + KNOCK_MS });
  }

  private tickShoves(dt: number): void {
    for (const [t, s] of this.shoves) {
      if (!this.alive(t) || this.now >= s.until) { this.shoves.delete(t); continue; }
      if (t === this.api.player) continue; // rides playerVelocity
      const p = this.clamp(t.x + s.vx * dt, t.y + s.vy * dt, 20);
      t.setPosition(p.x, p.y);
    }
  }

  // ── Q: Final Stand ─────────────────────────────────────────────────────────

  standing(owner: Owner): boolean { return this.now < this.side(owner).standUntil; }

  doQ(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    this.side(owner).standUntil = this.now + STAND_MS;
    this.installHooks(); // a death later this same frame counts
    this.addFx('revive', owner, f.x, f.y, { r: 60, ms: 420 });
    this.sfx(owner, 'thunder', f.x, 0.9, 0.7);
    this.sfx(owner, 'heartbeat', f.x, 1.2, 0.9);
  }

  /** Q+: a death is still owed one refusal, and the ultimate is charged. */
  private damnationReady(owner: Owner): boolean {
    return this.up(owner, 'q') && !this.side(owner).damned && this.ampSlot(owner) !== 'q'
      && this.fighter(owner).getCooldownRatio(PAIN_ID.q) >= 1;
  }

  /** Health just reached 0. Final Stand first (it is the one that was paid for), then Damnation. */
  private refuseDeath(owner: Owner): boolean {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.isPain(owner)) return false;
    let hp: number;
    if (this.standing(owner)) {
      hp = Math.max(1, Math.round(s.pain));
      s.pain = 0;
      s.standUntil = 0;
      this.record(owner, 'standRevives');
    } else if (this.damnationReady(owner)) {
      hp = DAMNATION_HP;
      s.damned = true;
    } else return false;
    f.hp = hp;
    const byTorture = s.selfDealt > 0 && this.up(owner, 'r');
    const dealt = s.selfDealt;
    this.risen(owner, byTorture);
    if (byTorture) this.scream(owner, Math.max(BIG_SCREAM_MIN, dealt * BIG_SCREAM_MULT), true);
    return true;
  }

  private risen(owner: Owner, boosted: boolean): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.frenzy = null;
    s.dash = null;
    s.leap = null;
    s.standUntil = 0;
    s.ghostUntil = this.now + REVIVE_GHOST_MS;
    f.painGhost = this.owns(f);
    if (boosted) s.boostUntil = this.now + BOOST_MS;
    this.addFx('revive', owner, f.x, f.y, { r: 130, ms: 760 });
    this.sfx(owner, 'thunder', f.x, 0.7, 1);
    this.shake(owner, 380, 0.013);
    if (owner === 'player') {
      this.api.scene.cameras.main.flash(220, 255, 30, 30);
      this.send(`pn-rv:${boosted ? 1 : 0}`);
    }
  }

  // ── Mastery: Pain Amplifier ────────────────────────────────────────────────

  ampReady(owner: Owner): boolean {
    const f = this.fighter(owner);
    const wall = Date.now();
    return this.now >= this.side(owner).ampReadyAt && !this.busy(owner) && wall >= f.disarmedUntil && wall >= f.silencedUntil;
  }

  doAmplifier(owner: Owner, ang: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    this.side(owner).ampReadyAt = this.now + AMP_CD;
    this.waves.push({ owner, x: f.x + Math.cos(ang) * 24, y: f.y + Math.sin(ang) * 24, ang, gone: 0, hit: new Set() });
    this.avatars[owner]?.play('dash', ang, 300);
    this.sfx(owner, 'plasma-arc', f.x, 0.9, 0.7);
    if (owner === 'player') this.send(`pn-am:${(Math.PI - ang).toFixed(3)}`);
  }

  private waveHalf(w: Wave): number {
    return splashOf(this.fighter(w.owner), WAVE_HALF_0 + (WAVE_HALF_1 - WAVE_HALF_0) * Math.min(1, w.gone / WAVE_RANGE));
  }

  private tickWaves(dt: number): void {
    for (const w of this.waves) {
      w.x += Math.cos(w.ang) * WAVE_SPEED * dt;
      w.y += Math.sin(w.ang) * WAVE_SPEED * dt;
      w.gone += WAVE_SPEED * dt;
      if (!this.simulates(w.owner)) continue;
      const half = this.waveHalf(w);
      for (const t of this.targetsOf(w.owner)) {
        const body = this.root(t);
        if (w.hit.has(body)) continue;
        const dx = t.x - w.x, dy = t.y - w.y;
        const along = dx * Math.cos(w.ang) + dy * Math.sin(w.ang);
        const across = Math.abs(-dx * Math.sin(w.ang) + dy * Math.cos(w.ang));
        if (Math.abs(along) > 20 + this.bodyR(t) || across > half + this.bodyR(t) * 0.6) continue;
        w.hit.add(body);
        this.hurt(w.owner, t, WAVE_DMG, w.x, w.y, { aoe: true });
        this.implant(w.owner, body);
        if (w.owner === 'player' && body === this.api.npc) this.send('pn-im');
      }
    }
    this.waves = this.waves.filter((w) => w.gone < WAVE_RANGE);
  }

  private vitals(f: Fighter): number { return f.hp + f.shieldHp; }
  private implant(by: Owner, t: Fighter): void {
    this.implants.set(t, { by, start: this.now, until: this.now + AMP_MS, taken: 0, last: this.vitals(t) });
    this.sfx(by, 'electric-charge', t.x, 0.8, 0.6);
  }
  /** What the charge would do if it went off now. */
  private ampDamage(m: Implant): number { return Math.min(AMP_DMG_MAX, AMP_DMG + m.taken * AMP_SHARE); }

  private tickImplants(): void {
    for (const [t, m] of this.implants) {
      if (!t.active || t.hp <= 0) { this.implants.delete(t); continue; }
      // Read off the health itself, so it counts every source, on an online replica too.
      const v = this.vitals(t);
      if (v < m.last) m.taken += m.last - v;
      m.last = v;
      if (this.now < m.until) continue;
      this.implants.delete(t);
      if (!this.simulates(m.by)) continue;
      const dmg = this.ampDamage(m);
      const r = splashOf(this.fighter(m.by), AMP_R);
      this.blastFx(m.by, t.x, t.y, dmg);
      if (m.by === 'player') this.send(`pn-bm:${Math.round(this.mx(t.x))}:${Math.round(t.y)}:${Math.round(dmg)}`);
      const x = t.x, y = t.y;
      for (const o of this.targetsOf(m.by)) {
        if (this.root(o) === t) continue;
        if (Math.hypot(o.x - x, o.y - y) <= r + this.bodyR(o) * 0.5) this.hurt(m.by, o, dmg / 2, x, y, { aoe: true });
      }
      this.hurt(m.by, t, dmg, x, y);
      this.api.notifyAoe(x, y, r, m.by, dmg);
    }
  }

  private blastFx(owner: Owner, x: number, y: number, dmg: number): void {
    const k = dmg / AMP_DMG_MAX;
    this.addFx('blast', owner, x, y, { r: splashOf(this.fighter(owner), AMP_R) * (0.9 + k * 0.4), ms: 460 + k * 240 });
    this.sfx(owner, k > 0.5 ? 'explosion-medium' : 'explosion-small', x, 1.1, 0.8);
    this.sfx(owner, 'thunder', x, 1.2, 0.3 + k * 0.5);
    this.shake(owner, 160 + k * 200, 0.005 + k * 0.01);
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    for (const [f, fn] of this.filters) { if (f.painFilter === fn) f.painFilter = null; f.painIncomingMult = 1; f.painGhost = false; }
    for (const [f, d] of this.defiers) if (f.deathDefier === d.fn) f.deathDefier = d.prev;
    this.filters.clear();
    this.defiers.clear();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.fists.clear();
    this.punched.clear();
    this.waves = [];
    this.implants.clear();
    this.shoves.clear();
    this.flights.clear();
    this.buried.clear();
    this.fx = [];
    this.fLabel = '';
    for (const o of BOTH) { this.avatars[o]?.destroy(); this.avatars[o] = null; }
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx, this.uiGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.uiGfx = null;
    if (this.scaler) { BaseAvatar.rigScalers.delete(this.scaler); this.scaler = null; }
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    this.groundGfx ??= scene.add.graphics().setDepth(2.6);
    this.airGfx ??= scene.add.graphics().setDepth(8.4);
    this.uiGfx ??= scene.add.graphics().setDepth(9.2);
    if (this.scaler) return;
    // A thrown body and a leaping Pain swell toward the camera; a buried one sits lower.
    this.scaler = (x, y) => {
      const on = (f: Fighter | null): boolean => !!f && Math.abs(f.x - x) < 6 && Math.abs(f.y - y) < 6;
      for (const [f, l] of this.flights) if (on(f)) return 1 + 0.45 * Math.sin(Math.PI * Math.min(1, (this.now - l.start) / l.ms));
      for (const f of this.buried.keys()) if (on(f)) return 0.88;
      for (const o of BOTH) {
        const l = this.side(o).leap;
        if (l?.kind === 'slam' && on(this.fighter(o))) return 1 + 0.5 * Math.sin(Math.PI * Math.min(1, (this.now - l.start) / l.ms));
      }
      return 1;
    };
    BaseAvatar.rigScalers.add(this.scaler);
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      if (!this.isPain(owner)) { this.avatars[owner]?.destroy(); this.avatars[owner] = null; continue; }
      const av = this.avatars[owner] ??= makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new PainAvatar(this.api.scene, this.col(owner));
      const f = this.fighter(owner);
      const s = this.side(owner);
      if (av instanceof PainAvatar) {
        av.pain = s.pain / this.painMax(owner);
        av.consumed = this.standing(owner) || this.now < s.boostUntil;
        av.stabbing = !!s.frenzy || this.now - s.stabAt < 240;
      }
      const ang = s.dash ? s.dash.ang : this.aimAngle(owner);
      av.setFacing(ang);
      av.setMastered(this.mastered(owner));
      if (s.frenzy || this.now - s.stabAt < 200) av.setHold('brace', ang);
      else if (s.dash) av.setHold('reach', ang);
      else if (this.now < s.ghostUntil) av.setHold('ride', ang);
      else av.setHold(null);
      av.update(delta, f?.x ?? 0, f?.y ?? 0, this.alive(f) && !f.forceInvisible ? 1 : 0);
    }
  }

  private idle(): boolean {
    return !this.isPain('player') && !this.isPain('npc') && !this.avatars.player && !this.avatars.npc && !this.filters.size
      && !(this.fists.size || this.waves.length || this.implants.size || this.shoves.size || this.flights.size || this.buried.size || this.fx.length);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.ensureLayers();
    this.installHooks();
    for (const o of BOTH) {
      this.tickBarrage(o);
      this.tickFrenzy(o);
      this.tickDash(o, dt);
      this.tickLeap(o, dt);
      const c = this.side(o).combo;
      if (c && (this.now >= c.until || !this.alive(c.target))) this.side(o).combo = null;
    }
    this.tickFists(dt);
    this.tickWaves(dt);
    this.tickImplants();
    this.tickShoves(dt);
    this.tickFlights();
    this.tickBuried();
    this.syncPain();
    this.fx = this.fx.filter((e) => this.now - e.born < e.ms);
    this.relabelF();
    this.statusTray();
    this.draw();
    this.updateAvatars(delta);
  }

  /** The F card names what the next press does. */
  private relabelF(): void {
    if (!this.isPain('player')) return;
    const c = this.comboOf('player');
    const name = c ? (c.stage === 'leap' ? 'Leap Slam' : 'Combo King') : sugarElement.abilities[3].name;
    if (name === this.fLabel) return;
    this.fLabel = name;
    this.api.abilityBars.find((b) => b.abilityId === PAIN_ID.f)?.lbl?.setText(`F  ${name}`);
  }

  private statusTray(): void {
    const mine = this.isPain('player');
    const s = this.side('player');
    const p = this.api.player;
    const max = this.painMax('player');
    const set = this.api.setStatusIndicator;
    set('pain-store', mine && s.pain >= 1 ? {
      name: 'Pain', emoji: '💢', color: PN.bolt, count: Math.round(s.pain), suffix: `/${max}`,
      description: this.mastered('player')
        ? `Fuel for Barrage and the Shoulder Check recasts. You take ${Math.round(RESIST_MAX * 100 * Math.min(1, s.pain / RESIST_FULL_AT))}% less damage.`
        : 'Fuel for Barrage and the Shoulder Check recasts.',
    } : null);
    set('pain-grudge', mine && s.grudge > 0 ? {
      name: 'Grudge', emoji: '👊', color: PN.boltHot, count: Math.round(s.grudge),
      description: 'Extra damage on your next Bout.',
    } : null);
    set('pain-stand', mine && this.standing('player') ? {
      name: 'Final Stand', emoji: '🩸', color: PN.hair, until: s.standUntil,
      description: 'Die now and you get back up with health equal to your pain.',
    } : null);
    set('pain-boost', mine && this.now < s.boostUntil ? {
      name: 'Screaming', emoji: '😱', color: PN.hairTip, until: s.boostUntil,
      description: '+35% damage and +30% speed.',
    } : null);
    const b = p ? this.buried.get(p) : undefined;
    set('pain-buried', b ? {
      name: 'Buried', emoji: '🕳️', color: PN.dirt, until: b.until,
      description: 'Stuck in the ground: you cannot move or cast, and your own traps and puddles hurt you.',
    } : null);
    const m = p ? this.implants.get(p) : undefined;
    set('pain-amplified', m ? {
      name: 'Amplified', emoji: '⚡', color: PN.bolt, until: m.until, count: Math.round(this.ampDamage(m)),
      description: 'A charge that goes off when this ends. Every point of damage you take makes it worse.',
    } : null);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx, ag = this.airGfx, ug = this.uiGfx;
    if (!gg || !ag || !ug) return;
    gg.clear(); ag.clear(); ug.clear();
    const now = this.now;

    for (const [p, i] of this.fists) {
      if (p.active) drawFistAura(ag, this.col(i.owner), p.x, p.y, p.rotation, i.scale, Math.min(1, i.left / 60));
    }
    for (const p of this.punched.keys()) {
      if (p.active) crackle(ag, this.col(p.isFromPlayer ? 'npc' : 'player'), p.x, p.y, 7, 2, 1, 10);
    }
    for (const w of this.waves) drawWave(ag, this.col(w.owner), w.x, w.y, w.ang, this.waveHalf(w), Math.min(1, (WAVE_RANGE - w.gone) / 90));

    for (const [t, l] of this.flights) {
      const p = Math.min(1, (now - l.start) / l.ms);
      const h = Math.sin(Math.PI * p);
      gg.fillStyle(0x000000, 0.35 - h * 0.15);
      gg.fillEllipse(t.x, t.y + 24 + h * 26, 34 * (1 - h * 0.35), 10 * (1 - h * 0.35));
      gg.lineStyle(2, this.col(l.by)(PN.bolt), 0.5 + 0.3 * p);
      gg.strokeEllipse(l.x1, l.y1 + 14, 60 * (1.3 - p * 0.3), 28 * (1.3 - p * 0.3));
    }
    for (const [t, b] of this.buried) {
      const a = Math.min(1, (now - b.start) / 90, (b.until - now) / 250);
      drawBuried(gg, ag, t.x, t.y, b.seed, a);
    }
    // Implanted charges: more lightning, and a hotter core, the more damage has gone in.
    for (const [t, m] of this.implants) {
      const k = (this.ampDamage(m) - AMP_DMG) / (AMP_DMG_MAX - AMP_DMG);
      const near = Phaser.Math.Clamp(1 - (m.until - now) / 1500, 0, 1);
      const col = this.col(m.by);
      const pulse = 0.5 + 0.5 * Math.sin(now / (120 - near * 80));
      ag.fillStyle(col(PN.bolt), 0.16 + 0.2 * k + near * 0.2 * pulse);
      ag.fillCircle(t.x, t.y, 9 + k * 9 + pulse * 3 + near * 6);
      ag.fillStyle(col(PN.boltHot), 0.5 + near * 0.4 * pulse);
      ag.fillCircle(t.x, t.y, 3 + k * 4);
      crackle(ag, col, t.x, t.y, 17, 2 + Math.round(k * 7), 1, 18 + k * 34, 1.6 + k * 1.8);
      ug.lineStyle(2.4, col(PN.bolt), 0.8);
      ug.beginPath();
      ug.arc(t.x, t.y, 30, -Math.PI / 2, -Math.PI / 2 + TAU * ((m.until - now) / AMP_MS), false);
      ug.strokePath();
    }

    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!this.isPain(owner) || !this.alive(f) || f.forceInvisible) continue;
      const s = this.side(owner);
      const col = this.col(owner);
      drawPainBar(ug, col, f.x, f.y + 33, s.pain, this.painMax(owner));

      // Endure: a red shell that hardens as the window's 50 damage is used up.
      if (this.mastered(owner)) {
        const u = this.endureUsed(owner);
        ag.lineStyle(1.4 + u * 2, col(PN.bolt), 0.25 + u * 0.6);
        ag.strokeCircle(f.x, f.y, 27 + Math.sin(now / 90) * 1.2);
        if (Math.random() < 0.25 + u) crackle(ag, col, f.x, f.y, 26, u >= 1 ? 4 : 1, 0.5 + u * 0.5, 5);
      }
      if (s.dash) {
        // The shoulder: a plate of red energy across the front, streaks behind.
        const a = s.dash.ang;
        ag.lineStyle(7, col(PN.bolt), 0.35);
        ag.beginPath(); ag.arc(f.x, f.y, 29, a - 1.05, a + 1.05, false); ag.strokePath();
        ag.lineStyle(2.4, col(PN.boltHot), 0.95);
        ag.beginPath(); ag.arc(f.x, f.y, 29, a - 0.95, a + 0.95, false); ag.strokePath();
        for (let i = 0; i < 3; i++) {
          const b0 = a - 1 + Math.random(), b1 = b0 + 0.9;
          redBolt(ag, col, f.x + Math.cos(b0) * 29, f.y + Math.sin(b0) * 29, f.x + Math.cos(b1) * 33, f.y + Math.sin(b1) * 33, 1.6, 0.95, 5);
        }
        for (let i = -1; i <= 1; i++) {
          const px = f.x - Math.sin(a) * i * 13, py = f.y + Math.cos(a) * i * 13;
          gg.lineStyle(3, col(PN.bolt), 0.4);
          gg.lineBetween(px - Math.cos(a) * 18, py - Math.sin(a) * 18, px - Math.cos(a) * (52 - Math.abs(i) * 14), py - Math.sin(a) * (52 - Math.abs(i) * 14));
        }
      }
      if (s.leap) {
        const l = s.leap;
        const p = Math.min(1, (now - l.start) / l.ms);
        gg.fillStyle(0x000000, 0.25);
        gg.fillEllipse(f.x, f.y + 26, 32, 10);
        if (l.kind === 'slam') {
          gg.lineStyle(2.4, col(PN.bolt), 0.4 + p * 0.5);
          gg.strokeEllipse(l.target.x, l.target.y + 8, SLAM_R * 2 * (1.25 - p * 0.25), SLAM_R * 1.2 * (1.25 - p * 0.25));
        } else redBolt(ag, col, f.x, f.y, l.target.x, l.target.y, 2, 0.8, 8);
      }
      // Whom F will go for, and how long is left to press it.
      const c = owner === 'player' ? this.comboOf(owner) : null;
      if (c) {
        const ok = this.comboReady(owner);
        ug.lineStyle(3, col(ok ? PN.bolt : 0x777777), 0.9);
        ug.beginPath();
        ug.arc(c.target.x, c.target.y, 34, -Math.PI / 2, -Math.PI / 2 + TAU * ((c.until - now) / c.ms), false);
        ug.strokePath();
      }
      if (this.standing(owner)) {
        const left = (s.standUntil - now) / STAND_MS;
        ug.lineStyle(3, col(PN.hair), 0.9);
        ug.beginPath();
        ug.arc(f.x, f.y, 38, -Math.PI / 2, -Math.PI / 2 + TAU * left, false);
        ug.strokePath();
        if (owner === 'player') this.drawVignette(ug, col, 0.5 + 0.5 * Math.sin(now / 130));
      }
    }
    for (const e of this.fx) this.drawFx(gg, ag, e, (now - e.born) / e.ms);
  }

  /** Final Stand: the edges of the screen close in, red. */
  private drawVignette(g: Phaser.GameObjects.Graphics, col: ColorFn, pulse: number): void {
    const w = this.api.width, h = this.api.height;
    for (let i = 0; i < 5; i++) {
      const t = 12 + i * 11 + pulse * 5;
      g.fillStyle(col(PN.deep), 0.12);
      g.fillRect(0, 0, w, t);
      g.fillRect(0, h - t, w, t);
      g.fillRect(0, t, t, h - t * 2);
      g.fillRect(w - t, t, t, h - t * 2);
    }
  }

  private drawFx(gg: Phaser.GameObjects.Graphics, ag: Phaser.GameObjects.Graphics, e: Fx, p: number): void {
    const a = 1 - p;
    const col = this.col(e.owner);
    switch (e.kind) {
      case 'hit': {
        ag.fillStyle(col(PN.boltHot), 0.9 * a);
        ag.fillCircle(e.x, e.y, e.r * 0.4 * (1 + p * 0.5));
        for (let k = 0; k < 6; k++) {
          const q = e.ang + (k - 2.5) * 0.5;
          redBolt(ag, col, e.x + Math.cos(q) * e.r * 0.3, e.y + Math.sin(q) * e.r * 0.3,
            e.x + Math.cos(q) * e.r * (0.9 + p), e.y + Math.sin(q) * e.r * (0.9 + p), 1.8, a, 4);
        }
        break;
      }
      case 'fizzle':
        crackle(ag, col, e.x, e.y, 3, 4, a, e.r * (0.6 + p));
        break;
      case 'block':
        ag.lineStyle(2.4, col(PN.boltHot), a);
        ag.strokeCircle(e.x, e.y, e.r * (0.4 + p));
        crackle(ag, col, e.x, e.y, 4, 3, a, e.r);
        break;
      case 'stab': {
        // Drops of red light thrown off the wound.
        for (let k = 0; k < 7; k++) {
          const q = -Math.PI / 2 + (hash01(e.born + k) - 0.5) * 2.6;
          const d = e.r * p * (0.7 + hash01(k * 3 + e.born));
          ag.fillStyle(col(k % 2 ? PN.cut : PN.bolt), a);
          ag.fillCircle(e.x + Math.cos(q) * d, e.y + Math.sin(q) * d + p * p * 16, 2.6 * a + 0.6);
        }
        redBolt(ag, col, e.x - e.r * 0.6, e.y - e.r * 0.4, e.x + e.r * 0.6, e.y + e.r * 0.4, 2, a, 3);
        break;
      }
      case 'scream': {
        for (let ring = 0; ring < 4; ring++) {
          const q = p * 1.3 - ring * 0.1;
          if (q <= 0 || q > 1) continue;
          const r = e.r * q, n = Math.max(20, Math.round(r / 9));
          ag.lineStyle(5 - ring, col(ring ? PN.bolt : PN.boltHot), (1 - q) * 0.9);
          ag.beginPath();
          for (let k = 0; k <= n; k++) {
            const w = k * (TAU / n), rr = r + (k % 2 ? 7 : -7) * (1 - q * 0.5);
            if (k) ag.lineTo(e.x + Math.cos(w) * rr, e.y + Math.sin(w) * rr);
            else ag.moveTo(e.x + rr, e.y);
          }
          ag.strokePath();
        }
        gg.fillStyle(col(PN.bolt), 0.14 * a);
        gg.fillCircle(e.x, e.y, e.r * Math.min(1, p * 1.3));
        break;
      }
      case 'slam': {
        gg.fillStyle(PN.ink, 0.4 * a);
        gg.fillEllipse(e.x, e.y + 8, e.r * 1.7, e.r);
        for (let k = 0; k < 9; k++) {
          const q = k * (TAU / 9) + hash01(e.born + k) * 0.5;
          const r = e.r * (0.7 + hash01(k + e.born * 0.5) * 0.4);
          gg.lineStyle(3, PN.ink, 0.8 * a);
          gg.lineBetween(e.x, e.y + 8, e.x + Math.cos(q) * r, e.y + 8 + Math.sin(q) * r * 0.62);
          if (k % 2) redBolt(gg, col, e.x, e.y + 8, e.x + Math.cos(q) * r, e.y + 8 + Math.sin(q) * r * 0.62, 1.6, a, 5);
          ag.fillStyle(PN.dirt, a);
          const d = e.r * (0.35 + p * 0.7);
          ag.fillRect(e.x + Math.cos(q) * d - 3, e.y + Math.sin(q) * d * 0.62 - Math.sin(Math.PI * p) * 26, 6 * a + 1, 6 * a + 1);
        }
        ag.lineStyle(4, col(PN.bolt), a);
        ag.strokeEllipse(e.x, e.y + 8, e.r * 2 * Math.min(1, 0.4 + p), e.r * 1.24 * Math.min(1, 0.4 + p));
        break;
      }
      case 'revive':
      case 'blast': {
        const r = e.r * (0.3 + p * 0.7);
        ag.fillStyle(col(PN.bolt), 0.32 * a);
        ag.fillCircle(e.x, e.y, r);
        ag.fillStyle(col(PN.boltHot), 0.75 * a * a);
        ag.fillCircle(e.x, e.y, r * 0.45);
        ag.lineStyle(4 * a + 1, col(PN.boltHot), a);
        ag.strokeCircle(e.x, e.y, r);
        for (let k = 0; k < 9; k++) {
          const q = Math.random() * TAU;
          redBolt(ag, col, e.x, e.y, e.x + Math.cos(q) * r * 1.25, e.y + Math.sin(q) * r * 1.25, 2.4, a, 11);
        }
        // Coming back: a strike out of the sky.
        if (e.kind === 'revive' && p < 0.45) redBolt(ag, col, e.x + (Math.random() - 0.5) * 40, e.y - 320, e.x, e.y, 4, a, 20);
        break;
      }
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isPain('player')) return;
    const p = this.api.player;
    const s = this.side('player');
    const { eKey, rKey, fKey, qKey } = this.api;
    if (!this.alive(p)) { s.rDownAt = 0; return; }
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const denied = (): void => Sfx.play('ui-denied', { volume: 0.3 });
    const amp = this.ampSlot('player');

    if (s.frenzy && !rKey.isDown) this.endFrenzy('player');
    if (pointer.leftButtonDown() && !this.busy('player') && !s.barrage) p.castAbility(PAIN_ID.click, ctx());

    if (just(eKey)) {
      if (this.busy('player') || s.barrage) denied();
      else {
        this.syncPain(true);
        if (!p.castAbility(PAIN_ID.e, ctx())) denied();
      }
    }

    // Torture: let go quickly for one stab; keep holding and it becomes the frenzy.
    if (amp !== 'r') {
      if (just(rKey)) {
        if (!this.busy('player') && p.getCooldownRatio(PAIN_ID.r) >= 1) s.rDownAt = this.now;
        else denied();
      }
      if (s.rDownAt > 0) {
        if (!rKey.isDown) {
          s.rDownAt = 0;
          p.castAbility(PAIN_ID.r, ctx());
        } else if (this.now - s.rDownAt >= HOLD_AFTER) {
          s.rDownAt = 0;
          this.startFrenzy('player', () => p.castAbility(PAIN_ID.r, ctx()));
        }
      }
    }
    if (amp !== 'f' && just(fKey)) {
      if (this.comboOf('player')) {
        if (Date.now() < p.disarmedUntil || !this.recastF('player')) denied();
      } else if (this.busy('player') || !p.castAbility(PAIN_ID.f, ctx())) denied();
    }
    if (amp !== 'q' && just(qKey) && (this.standing('player') || !p.castAbility(PAIN_ID.q, ctx()))) denied();
    if (amp && just(amp === 'r' ? rKey : amp === 'f' ? fKey : qKey)) {
      if (this.ampReady('player')) this.doAmplifier('player', Math.atan2(mouseY - p.y, mouseX - p.x));
      else denied();
    }
  }

  private startFrenzy(owner: Owner, cast: () => boolean): boolean {
    const s = this.side(owner);
    s.holdCast = true;
    if (owner === 'player') this.send('pn-hd');
    if (cast()) return true;
    s.holdCast = false;
    if (owner === 'player') this.send('pn-he');
    return false;
  }

  private speedMult(who: Owner): number {
    const f = this.fighter(who);
    if (!this.alive(f)) return 1;
    if (this.buried.has(f) || this.flights.has(f)) return 0;
    if (!this.isPain(who)) return 1;
    const s = this.side(who);
    let m = 1;
    if (s.frenzy) m *= FRENZY_WALK;
    if (s.barrage) m *= BARRAGE_WALK;
    if (this.now < s.boostUntil) m *= BOOST_SPEED;
    return m;
  }
  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  playerVelocity(_speed: number): { vx: number; vy: number } | null {
    const p = this.api.player;
    if (!this.alive(p)) return null;
    if (this.flights.has(p) || this.buried.has(p)) return { vx: 0, vy: 0 };
    const sh = this.shoves.get(p);
    if (sh) return { vx: sh.vx, vy: sh.vy };
    if (!this.isPain('player')) return null;
    const s = this.side('player');
    if (s.leap) return this.leapVelocity('player');
    if (s.dash) return { vx: Math.cos(s.dash.ang) * DASH_SPEED, vy: Math.sin(s.dash.ang) * DASH_SPEED };
    return null;
  }

  isPlayerControlLost(): boolean {
    const p = this.api.player;
    if (!p) return false;
    if (this.flights.has(p) || this.buried.has(p) || this.shoves.has(p)) return true;
    const s = this.side('player');
    return this.isPain('player') && (!!s.dash || !!s.leap);
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n || !this.owns(n)) return false;
    if (this.flights.has(n) || this.buried.has(n) || this.shoves.has(n)) return true;
    const s = this.side('npc');
    return this.isPain('npc') && (!!s.dash || !!s.leap);
  }

  /** The shoulder breaks shots from ahead; a shot a fist has struck still hurts like the whole thing. */
  blocksProjectile(proj: Projectile): boolean {
    if (!proj.active || proj.isHeal) return false;
    const holder: Owner = proj.isFromPlayer ? 'npc' : 'player';
    if (!this.isPain(holder)) return false;
    const f = this.fighter(holder);
    const d = this.side(holder).dash;
    if (d && this.alive(f)) {
      const v = (proj.body as Phaser.Physics.Arcade.Body | null)?.velocity;
      // Where it came from: against its flight, or its position if it is hanging still.
      const from = v && Math.hypot(v.x, v.y) > 20 ? Math.atan2(-v.y, -v.x) : Math.atan2(proj.y - f.y, proj.x - f.x);
      if (Math.abs(Phaser.Math.Angle.Wrap(from - d.ang)) < DASH_GUARD) {
        this.stopShot(proj);
        this.addFx('block', holder, proj.x, proj.y, { r: 22, ms: 240 });
        this.sfx(holder, 'shield-block', proj.x, 1.3, 0.5);
        return true;
      }
    }
    const owed = this.punched.get(proj);
    if (owed !== undefined) {
      this.punched.delete(proj);
      // The shot's own machine decides whether it hit, so that is where the pain is counted.
      if (this.simulates(proj.isFromPlayer ? 'player' : 'npc')) {
        if (this.owns(f)) this.gainPain(holder, owed);
        else this.send(`pn-bp:${owed.toFixed(1)}`);
      }
    }
    return false;
  }

  cancelCharges(f: Fighter): string[] {
    const out: string[] = [];
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f || !this.isPain(owner)) continue;
      const s = this.side(owner);
      s.rDownAt = 0;
      if (s.barrage) { s.barrage = null; out.push('Barrage'); }
      if (s.frenzy) { s.frenzy = null; if (owner === 'player') this.send('pn-he'); out.push('Torture'); }
      if (s.dash) { this.endDash(owner); out.push('Shoulder Check'); }
    }
    return out;
  }

  getBarRatio(abilityId: string): number | null {
    if (!this.isPain('player')) return null;
    const s = this.side('player');
    if (abilityId === PAIN_AMPLIFIER_ID) return Phaser.Math.Clamp(1 - (s.ampReadyAt - this.now) / AMP_CD, 0, 1);
    if (abilityId === PAIN_ID.f && this.comboOf('player')) return this.comboReady('player') ? 1 : 0.5;
    if (abilityId === PAIN_ID.q && this.standing('player')) return (s.standUntil - this.now) / STAND_MS;
    return null;
  }

  /** Online pseudo-casts, all `pn-`. They describe the sender's Pain (our npc) or our own body. */
  replayNet(id: string): boolean {
    if (!id.startsWith('pn-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const s = this.side('npc');
    const me = this.api.player;
    switch (head) {
      case 'pn-p': s.pain = Phaser.Math.Clamp(n(0), 0, PAIN_MAX_UP); break;
      case 'pn-hd': s.holdCast = true; break;
      case 'pn-he': s.holdCast = false; s.frenzy = null; break;
      case 'pn-rv': this.risen('npc', rest[0] === '1'); break;
      case 'pn-sc': this.screamFx('npc', n(0), rest[1] === '1'); break;
      case 'pn-kb': if (this.alive(me)) this.knock('npc', me, n(0), Math.min(900, n(1)), true); break;
      case 'pn-lp': if (this.alive(me)) this.startLeap('npc', me, rest[0] === 'g', rest[0] === 'g' ? 300 : LEAP_MS); break;
      case 'pn-sl': s.leap = null; this.slamFx('npc', this.mx(n(0)), n(1)); break;
      case 'pn-tw': {
        s.leap = null;
        const p = this.clamp(this.mx(n(0)), n(1), 30);
        if (this.alive(me) && !this.immovable(me)) this.fly('npc', me, p.x, p.y);
        break;
      }
      case 'pn-de': s.dash = null; break;
      case 'pn-am': this.doAmplifier('npc', n(0)); break;
      case 'pn-im': if (this.alive(me)) this.implant('npc', me); break;
      case 'pn-bm': this.implants.delete(me); this.blastFx('npc', this.mx(n(0)), n(1), n(2)); break;
      case 'pn-bp': this.gainPain('player', Phaser.Math.Clamp(n(0), 0, 50)); break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every check kit-side:
  //   Shoulder Check → Leap Slam → Combo King: the recasts are pressed while they are live and
  //     affordable, and the throw goes onto the target's own traps when any are in reach (`npcThrowSpot`).
  //   Final Stand → Torture (R+): with a stand running out and pain banked it kills itself, to come
  //     back on that pain with the whole-arena scream and the boost (`npcMartyr`).
  //   Torture → Barrage: it tortures itself only with room to do it, then burns the pain up close.
  //   Pain Amplifier → Barrage: the wave goes first when both are up, so the flurry feeds the charge.
  //   Desperation: with Click+ it punches at a shot on its way in rather than past it (`npcShotAim`).
  //   Shoulder Check as a shield: it dashes into incoming fire.

  private npcMartyr(): boolean {
    const s = this.side('npc');
    return this.standing('npc') && this.up('npc', 'r') && this.ampSlot('npc') !== 'r'
      && s.pain >= 45 && s.standUntil - this.now < 3200;
  }

  /** The target's own hazard nearest to where they stand, or straight back into the arena. */
  private npcThrowSpot(t: Fighter): Pt {
    const f = this.fighter('npc');
    let best: Pt | null = null;
    let bd = THROW_MAX;
    for (const h of this.api.floorHazards('player')) {
      const d = Math.hypot(h.x - f.x, h.y - f.y);
      if (d < bd) { bd = d; best = { x: h.x, y: h.y }; }
    }
    if (best) return best;
    const a = Math.atan2(t.y - f.y, t.x - f.x);
    return { x: f.x + Math.cos(a) * 110, y: f.y + Math.sin(a) * 110 };
  }

  /** A shot heading for the bot inside `max` px. */
  private npcIncoming(max: number): Projectile | null {
    const f = this.fighter('npc');
    for (const p of this.api.projectiles.getChildren() as Projectile[]) {
      if (!p.active || !p.isFromPlayer || p.isHeal || this.punched.has(p)) continue;
      const v = (p.body as Phaser.Physics.Arcade.Body | null)?.velocity;
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      if (v && d < max && (f.x - p.x) * v.x + (f.y - p.y) * v.y > 0.85 * d * Math.hypot(v.x, v.y)) return p;
    }
    return null;
  }

  bot(b: KitBot): string | null {
    const s = this.side('npc');
    const tgt = b.target;
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const amp = this.ampSlot('npc');
    const max = this.painMax('npc');
    if (s.leap || s.dash) return null;

    if (s.frenzy) {
      // Stop at a bar worth a Barrage, or when it is getting dangerous; a martyr goes all the way down.
      const enough = s.pain >= max * 0.55 || b.hpRatio < 0.5 || (b.dist < 90 && !this.up('npc', 'r'));
      if (!this.npcMartyr() && enough) this.endFrenzy('npc');
      return null;
    }
    if (this.npcMartyr() && this.startFrenzy('npc', () => b.cast(PAIN_ID.r))) return PAIN_ID.r;

    if (this.comboReady('npc') && !b.skipSpecials && Date.now() >= b.self.disarmedUntil) {
      this.recastF('npc');
      return null;
    }
    if (!b.skipSpecials) {
      if (amp !== 'q' && !this.standing('npc') && b.hpRatio < 0.35 && s.pain >= 40) {
        const c = cast(PAIN_ID.q); if (c) return c;
      }
      if (amp && this.ampReady('npc') && b.dist < WAVE_RANGE - 40) {
        this.doAmplifier('npc', Math.atan2(b.aimY - b.self.y, b.aimX - b.self.x));
        return PAIN_AMPLIFIER_ID;
      }
      if (!s.barrage && b.dist < 200 && s.pain >= Math.min(max * 0.5, 80)) {
        const c = cast(PAIN_ID.e); if (c) return c;
      }
      if (amp !== 'f' && ((b.dist > 80 && b.dist < 290) || (b.dist < 400 && this.npcIncoming(130)))) {
        const c = cast(PAIN_ID.f, tgt.x, tgt.y); if (c) return c;
      }
      // Grudge: a stab whenever the next Bout is close enough to deliver it.
      if (amp !== 'r' && this.focus('npc', 'grudge') && b.hpRatio > 0.45 && s.grudge === 0 && b.dist > 90 && b.dist < 300) {
        const c = cast(PAIN_ID.r); if (c) return c;
      }
      if (amp !== 'r' && b.hpRatio > 0.7 && s.pain < max * 0.25 && (b.dist > 220 || (this.up('npc', 'r') && b.dist < 150))
        && this.startFrenzy('npc', () => b.cast(PAIN_ID.r))) return PAIN_ID.r;
    }

    b.moveToward(tgt.x, tgt.y, 130);
    if (!s.barrage && b.dist < FIST_RANGE) {
      const shot = this.up('npc', 'click') ? this.npcIncoming(200) : null;
      return shot ? cast(PAIN_ID.click, shot.x, shot.y) : cast(PAIN_ID.click);
    }
    return null;
  }
}
