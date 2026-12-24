import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { ECLIPSE_FORM_TEXT } from '../eclipse';
import {
  EC, EclipseAvatar, EclipseForm, EclipseVariant, MarkKind, drawBurst, drawCharge, drawCrack, drawFlame, drawMarks,
  drawShard, drawSlashArc, drawStab,
} from './EclipseVisuals';

const BOTH: Owner[] = ['player', 'npc'];
type ColorFn = (base: number) => number;

export const ECLIPSE_ELEMENT_ID = 'eclipse';
export const ECLIPSE_ID = {
  strike: 'ecl-strike',
  barrage: 'ecl-barrage',
  mask: 'ecl-mask',
  path: 'ecl-path',
  penumbra: 'ecl-penumbra',
};

// ── Passive: Temporal Shift ───────────────────────────────────────────────────
const SWAP_DEBOUNCE_MS = 160;

// ── Marks ─────────────────────────────────────────────────────────────────────
const MARK_MS = 9000;
const SUN_HITS_PER_MARK = 5;
/** Each sun mark: the marked foe takes this much more of Eclipse's damage. */
const SUN_MARK_AMP = 0.08;
/** Each lunar mark: this share of Eclipse's damage to them comes back as shield. */
const LUNAR_SHIELD = 0.15;
const SHIELD_CAP = 60;
// Combos
const SOLAR_R = 95;
const SOLAR_DMG = 18;
const SUNBURNT_MS = 4000;
const FIRE_MS = 4000;
const FIRE_TICK_MS = 500;
const FIRE_DMG = 3;
const FIRE_DMG_STRONG = 5;
const CHILL_SLOW = 0.4;
const CHILL_MS = 2500;
const ICE_SHARDS = 6;
const ICE_DMG = 6;
const BLOOD_SHARDS = 8;
const BLOOD_DMG = 5;
const SHARD_SPEED = 430;
const SHARD_LIFE_MS = 1300;
const BLUE_MS = 4000;
const BLUE_DMG = 4;

// ── Click ─────────────────────────────────────────────────────────────────────
const SUN_STRIKE_MS = 110;
const SUN_STRIKE_RANGE = 64;
const SUN_STRIKE_ARC = 1.25;
const SUN_STRIKE_DMG = 3;
const MOON_STRIKE_MS = 900;
const MOON_STRIKE_RANGE = 120;
const MOON_STRIKE_ARC = 1.3;
const MOON_STRIKE_DMG = 18;
const MASK_IGNITE_MS = 2000;

// ── E: Barrage ────────────────────────────────────────────────────────────────
const BAR_STAGES = 3;
const BAR_STRIKE_MS = 210;
const BAR_DASH_MS = 110;
const BAR_SUN_STABS = 4;
const BAR_SUN_DMG = 4;
const BAR_SUN_RANGE = 78;
const BAR_MOON_DMG = 12;
const BAR_MOON_RANGE = 132;
const BAR_SUN_DASH = 55;
const BAR_MOON_DASH = 80;
const FIN_WINDUP_MS = 130;
const FIN_END_MS = 320;
const FIN_STAB_DMG = 22;
const FIN_STAB_RANGE = 90;
const VULN_MS = 4000;
const VULN_AMP = 0.2;
const FIN_ICE_SLOW = 0.35;
const FIN_ICE_MS = 2000;
const FIN_SLAM_R = 130;
const FIN_SLAM_DMG = 24;
const FIN_BOOM_R = 175;
const FIN_BOOM_DMG = 12;
const CRACK_MS = 3200;
const CRACK_TICK_MS = 400;
const CRACK_DMG = 3;
const CRACK_LEN = 160;
const CRACK_W = 20;

// ── R: Masks ──────────────────────────────────────────────────────────────────
const MASK_CD_MS = 14000;
const MASK_MS = 18000;
const SUN_MASK_HP = 25;
const MOON_MASK_HP = 75;
const SUN_MASK_DMG = 1.25;
const BOTH_SUN_DMG = 1.15;
const BOTH_MOON_RESIST = 0.85;
const DUSK_RESIST_MIN = 0.1;
const DUSK_RESIST_MAX = 0.4;
const SCORCH_SHARE = 0.5;

// ── F: Path of Flame / Moonleap ───────────────────────────────────────────────
const FLAME_SPEED = 820;
const FLAME_MAX = 420;
const FLAME_TOUCH = 26;
const FLAME_DMG = 7;
const FLAME_HIT_CD = 280;
const FLAME_SLAM_R = 110;
const FLAME_SLAM_DMG = 20;
const LEAP_CHARGE_MS = 900;
const LEAP_AIR_MS = 420;
const LEAP_MAX = 380;
const LEAP_R = 120;
const LEAP_DMG = 26;
const FLURRY_MS = 800;
const FLURRY_N = 8;
const FLURRY_R = 130;
const FLURRY_DMG = 4;

// ── Q: Penumbra ───────────────────────────────────────────────────────────────
const PENUMBRA_MS = 10000;
interface VariantStats { dmg: number; resist: number; speed: number; interval: number; range: number }
const VARIANT: Record<Exclude<EclipseVariant, null>, VariantStats> = {
  knight: { dmg: 1.5, resist: 0.5, speed: 0.8, interval: 800, range: 1.6 },
  blood: { dmg: 1.9, resist: 0.75, speed: 0.95, interval: 700, range: 1.4 },
  foursun: { dmg: 1.35, resist: 1, speed: 1.15, interval: 55, range: 1.1 },
  frost: { dmg: 1.05, resist: 0.75, speed: 1.05, interval: 80, range: 1.3 },
};
const KNIGHT_SHIELD_PER_HIT = 5;
const FROST_SLOW = 0.2;
const FROST_SLOW_MS = 600;

// Focuses
/** Syzygy: marks come quicker, and a combo leaves the mark that set it off. */
const SYZYGY_SUN_HITS = 3;
const SYZYGY_SUN_DMG = 2;
const SYZYGY_MOON_DMG = 14;
/** Masquerade: thicker masks, back sooner, that burst when they go. */
const MASQUERADE_HP = 1.4;
const MASQUERADE_CD_MS = 10000;
const MASQUERADE_R = 120;
const MASQUERADE_DMG = 24;
/** Twilight: the first hit after a swap is a heavy one; standing still in one form dulls the rest. */
const TWILIGHT_BONUS = 16;
const TWILIGHT_PRIME_MS = 1500;
const TWILIGHT_GAP_MS = 1200;
const TWILIGHT_STALE_MS = 3000;
const TWILIGHT_STALE = 0.75;
const TWILIGHT_MOVE = 1.5;
const TWILIGHT_MASK = 0.6;

interface Pt { x: number; y: number }
type ComboKind = 'solar' | 'chill' | 'blood' | 'blue';

interface MarkState {
  marks: MarkKind[];
  until: number;
  sunHits: number;
  sunburntUntil: number;
  fireUntil: number;
  fireNext: number;
  fireStrong: boolean;
  blueUntil: number;
  blueNext: number;
  vulnUntil: number;
  scorchAcc: number;
}
const makeMarks = (): MarkState => ({
  marks: [], until: 0, sunHits: 0, sunburntUntil: 0, fireUntil: 0, fireNext: 0, fireStrong: false,
  blueUntil: 0, blueNext: 0, vulnUntil: 0, scorchAcc: 0,
});

interface Mask { sun: boolean; moon: boolean; hp: number; max: number; until: number }

interface Barrage {
  stage: number;
  stageAt: number;
  entered: boolean;
  stageForm: EclipseForm;
  stabs: number;
  dashFrom: Pt | null;
  dashTo: Pt | null;
  swapped: boolean;
  finaleHit: boolean;
}

type Move =
  | { kind: 'flame'; pts: Pt[]; cum: number[]; dist: number; hitAt: Map<Fighter, number>; lastTrail: number }
  | { kind: 'leap'; phase: 'charge' | 'air'; at: number; fx: number; fy: number; tx: number; ty: number }
  | { kind: 'flurry'; at: number; x: number; y: number; done: number };

interface Side {
  form: EclipseForm;
  variant: EclipseVariant;
  penumbraUntil: number;
  strikeReadyAt: number;
  maskReadyAt: Record<EclipseForm, number>;
  mask: Mask | null;
  maskSent: string;
  barrage: Barrage | null;
  move: Move | null;
  marks: Map<Fighter, MarkState>;
  lastSwapAt: number;
  botPlan: ComboKind | null;
  /** Twilight: the next hit carries the bonus until this time, and when it was last spent. */
  primeUntil: number;
  primeUsedAt: number;
  /** Masquerade: faces of a mask that just broke, burst on the next tick. */
  shattered: MarkKind[] | null;
}
const makeSide = (): Side => ({
  form: 'sun', variant: null, penumbraUntil: 0, strikeReadyAt: 0, maskReadyAt: { sun: 0, moon: 0 }, mask: null,
  maskSent: '', barrage: null, move: null, marks: new Map(), lastSwapAt: -1e9, botPlan: null,
  primeUntil: 0, primeUsedAt: -1e9, shattered: null,
});

interface Fx {
  kind: 'slash' | 'stab' | 'burst' | 'ring';
  x: number; y: number; ang: number; r: number; spread: number; born: number; ms: number;
  c1: number; c2: number; width: number; seed: number; col: ColorFn;
}
interface Shard {
  owner: Owner; x: number; y: number; vx: number; vy: number; born: number; blood: boolean;
  dmg: number; exclude: Fighter | null; hit: Set<Fighter>; home: Fighter | null;
}
interface Crack { owner: Owner; pts: Pt[]; born: number; nextTick: number }
interface Ember { x: number; y: number; born: number; ms: number; blue: boolean; s: number }
interface Slow { pct: number; until: number }

/**
 * Eclipse — a melee brawler, half his face sun and half moon. Right-click (Temporal Shift) swaps
 * the sun kit (daggers) for the moon kit (a claymore) at any time, mid-attack included; the tray
 * relabels to the live form's abilities.
 *
 * - **Marks** live per (Eclipse side, target). Sun marks come every 5 sun hits and amplify
 *   Eclipse's own damage on that target; lunar marks come every moon hit and turn Eclipse's damage
 *   on them into shield. Applying a fourth mark sets off a combo decided by the three already
 *   there: 3 sun → solar blast (sunburnt: Eclipse's hits are true damage, plus a burn), 3 moon →
 *   chill + icy shrapnel at nearby foes, 2 moon 1 sun → blood moon (chill + homing blood shards),
 *   2 sun 1 moon → blue flame (true burn that shields Eclipse).
 * - **Masks** are one pooled shield on the Eclipse body (`Fighter.eclipseMaskAbsorb`), soaked
 *   before shields; the Dusk part also takes true damage and turns into resistance as it breaks
 *   (`Fighter.eclipseIncomingMult`). Each form's mask has its own kit cooldown; the R card shows it.
 * - **Penumbra** sets a variant (knight / blood / foursun / frost) whose numbers sit in `VARIANT`;
 *   right-click flips between the pair while it lasts.
 * - Scorch (Mask of Light) lowers the victim's max HP — health that cannot be healed back.
 *
 * Online (attacker-authoritative): damage, marks and combos are the Eclipse sim's; slows and
 * scorch go to the victim's own sim as relays. Relays, all `ecl-`: `f:form:variant` (swap),
 * `sl:pct:ms` (slow), `sc:amt` (scorch), `mr:marks:hits` and `cb:kind` (what the victim sees over
 * their head), `mk:flags:hp:max` (the mask, for the replica's resist).
 */
export class EclipseKit implements KitModule {
  readonly id = ECLIPSE_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: ColorFn;
  private readonly ncol: ColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private fx: Fx[] = [];
  private shards: Shard[] = [];
  private cracks: Crack[] = [];
  private embers: Ember[] = [];
  private slows = new Map<Fighter, Slow>();
  private slowed = new Set<Fighter>();
  private absorbing = new Set<Fighter>();
  private resisting = new Set<Fighter>();
  private crackHitAt = new Map<Fighter, number>();

  private prevRight = false;
  private barsForm: EclipseForm | null = null;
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
  private col(owner: Owner): ColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): EclipseAvatar | null {
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    return av instanceof EclipseAvatar ? av : null;
  }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }

  private focus(owner: Owner, name: 'syzygy' | 'masquerade' | 'twilight'): boolean {
    return this.api.hasFocus(owner, `eclipse-${name}`);
  }
  /** Marks, combos and mask bars mean something by their colour, so a focus leaves them alone. */
  private plain(owner: Owner): ColorFn {
    const f = this.focus(owner, 'syzygy') || this.focus(owner, 'masquerade') || this.focus(owner, 'twilight');
    return f ? (c) => c : this.col(owner);
  }
  private sunHitsNeeded(owner: Owner): number { return this.focus(owner, 'syzygy') ? SYZYGY_SUN_HITS : SUN_HITS_PER_MARK; }
  private maskCd(owner: Owner): number { return this.focus(owner, 'masquerade') ? MASQUERADE_CD_MS : MASK_CD_MS; }
  private maskHp(owner: Owner, form: EclipseForm): number {
    return (form === 'sun' ? SUN_MASK_HP : MOON_MASK_HP) * (this.focus(owner, 'masquerade') ? MASQUERADE_HP : this.focus(owner, 'twilight') ? TWILIGHT_MASK : 1);
  }
  private moveMult(owner: Owner): number { return this.focus(owner, 'twilight') ? TWILIGHT_MOVE : 1; }

  private isEcl(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === ECLIPSE_ELEMENT_ID : this.api.npcElementId === ECLIPSE_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  /** The bot drives this side here (offline npc). */
  private botDriven(owner: Owner): boolean { return owner === 'npc' && this.simulates('npc'); }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private send(id: string): void { if (this.online) this.api.broadcast(id); }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = this.avatar(owner);
    if (av) av.flare = 1;
  }

  private aimPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  private aimAngle(owner: Owner): number {
    const f = this.fighter(owner);
    const p = this.aimPoint(owner);
    return Math.atan2(p.y - f.y, p.x - f.x);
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

  private moveBody(f: Fighter, x: number, y: number): void {
    if (!this.owns(f) || !this.alive(f)) return;
    const q = this.clamp(x, y);
    f.setPosition(q.x, q.y);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
  }

  /** Targets inside a cone in front of a point. */
  private inArc(owner: Owner, x: number, y: number, ang: number, range: number, half: number): Fighter[] {
    return this.targetsOf(owner).filter((t) => {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d > range + this.bodyR(t)) return false;
      if (d < this.bodyR(t)) return true;
      return Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - y, t.x - x) - ang)) <= half;
    });
  }

  private inRadius(owner: Owner, x: number, y: number, r: number): Fighter[] {
    return this.targetsOf(owner).filter((t) => Math.hypot(t.x - x, t.y - y) <= r + this.bodyR(t));
  }

  private addFx(owner: Owner, kind: Fx['kind'], x: number, y: number, o: Partial<Fx>): void {
    this.fx.push({
      kind, x, y, ang: 0, r: 40, spread: 1, born: this.now, ms: 260, c1: EC.sun, c2: EC.sunLit, width: 1,
      seed: Math.random() * TAU, col: this.col(owner), ...o,
    });
  }

  private penumbra(owner: Owner): VariantStats | null {
    const v = this.side(owner).variant;
    return v ? VARIANT[v] : null;
  }

  // ── Damage ─────────────────────────────────────────────────────────────────

  /** Eclipse's outgoing multiplier from masks and Penumbra. */
  private outMult(owner: Owner): number {
    const s = this.side(owner);
    let m = 1;
    if (s.mask?.sun) m *= SUN_MASK_DMG;
    if (s.mask?.sun && s.mask.moon && s.form === 'sun') m *= BOTH_SUN_DMG;
    const v = this.penumbra(owner);
    if (v) m *= v.dmg;
    return m;
  }

  private marksOf(owner: Owner, t: Fighter): MarkState {
    const map = this.side(owner).marks;
    let m = map.get(t);
    if (!m) { m = makeMarks(); map.set(t, m); }
    return m;
  }

  /**
   * Every Eclipse hit goes through here — and only on the sim that decides it. Returns the damage
   * that landed.
   */
  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, o: { aoe?: boolean; dot?: boolean; trueDmg?: boolean } = {}): number {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return 0;
    const now = this.now;
    const m = this.side(owner).marks.get(t);
    const suns = m ? m.marks.filter((k) => k === 's').length : 0;
    const moons = m ? m.marks.length - suns : 0;
    let mult = this.outMult(owner) * (1 + SUN_MARK_AMP * suns);
    if (m && now < m.vulnUntil) mult *= 1 + VULN_AMP;
    if (!o.dot && this.focus(owner, 'twilight')) {
      const s = this.side(owner);
      if (now < s.primeUntil) {
        s.primeUntil = 0;
        s.primeUsedAt = now;
        base += TWILIGHT_BONUS;
        this.addFx(owner, 'burst', t.x, t.y, { r: 34, ms: 320, c1: EC.sun, c2: EC.moonLit });
      } else if (now - s.lastSwapAt > TWILIGHT_STALE_MS) mult *= TWILIGHT_STALE;
    }
    const dmg = Math.max(1, Math.round(base * mult));
    const trueDamage = !!o.trueDmg || (!!m && now < m.sunburntUntil);
    t.lastDamageOwner = owner;
    // A hit that never lands (invincible, dodged) must not leave the last hit's number behind.
    t.lastIncomingDamage = 0;
    t.takeDamage(dmg, { source: this.fighter(owner), sourceX: x, sourceY: y, trueDamage, aoe: o.aoe, fireDot: o.dot });
    const dealt = Math.max(0, t.lastIncomingDamage);
    if (dealt > 0 && moons > 0) this.shield(owner, dealt * LUNAR_SHIELD * moons);
    // Mask of Light: half of every hit on a burning foe is burnt away for good.
    if (dealt > 0 && !o.dot && this.side(owner).mask?.sun && m && now < m.fireUntil) this.scorch(owner, t, dealt * SCORCH_SHARE);
    return dealt;
  }

  private shield(owner: Owner, amt: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f) || !this.owns(f) || amt <= 0) return;
    if (f.shieldHp >= SHIELD_CAP) return;
    f.shieldHp = Math.min(SHIELD_CAP, f.shieldHp + Math.round(amt * 10) / 10);
  }

  /** Health burnt off the max — it cannot be healed back. */
  private scorch(owner: Owner, t: Fighter, amt: number): void {
    const m = this.marksOf(owner, t);
    m.scorchAcc += amt;
    const whole = Math.floor(m.scorchAcc);
    if (whole < 1) return;
    m.scorchAcc -= whole;
    if (this.owns(t)) t.reduceMaxHp(whole);
    else this.send(`ecl-sc:${whole}`);
  }

  private slow(t: Fighter, pct: number, ms: number): void {
    if (!this.alive(t)) return;
    if (!this.owns(t)) { this.send(`ecl-sl:${Math.round(pct * 100)}:${Math.round(ms)}`); return; }
    if (t.unstoppable) return;
    const cur = this.slows.get(t);
    const until = this.now + ms;
    this.slows.set(t, { pct: Math.max(pct, cur && this.now < cur.until ? cur.pct : 0), until: Math.max(until, cur?.until ?? 0) });
  }

  private tickSlows(): void {
    const now = this.now;
    for (const [f, s] of [...this.slows]) {
      if (!f.active || now >= s.until) {
        f.eclipseSlowMult = 1;
        this.slows.delete(f);
        this.slowed.delete(f);
        continue;
      }
      f.eclipseSlowMult = 1 - s.pct;
      this.slowed.add(f);
    }
  }

  private ignite(owner: Owner, t: Fighter, ms: number): void {
    const m = this.marksOf(owner, t);
    const now = this.now;
    if (now >= m.fireUntil) m.fireNext = now + FIRE_TICK_MS;
    m.fireUntil = Math.max(m.fireUntil, now + ms * t.statusDurMult);
    m.fireStrong = !!this.side(owner).mask?.sun;
  }

  // ── Marks and combos ───────────────────────────────────────────────────────

  private sunHit(owner: Owner, t: Fighter, n = 1): void {
    if (!this.simulates(owner)) return;
    const m = this.marksOf(owner, t);
    m.sunHits += n;
    const need = this.sunHitsNeeded(owner);
    while (m.sunHits >= need) {
      m.sunHits -= need;
      this.addMark(owner, t, 's');
    }
    this.relayMarks(owner, t, m);
  }

  private addMark(owner: Owner, t: Fighter, kind: MarkKind): void {
    if (!this.simulates(owner) || !this.alive(t)) return;
    const m = this.marksOf(owner, t);
    m.until = this.now + MARK_MS;
    if (m.marks.length >= 3) {
      const suns = m.marks.filter((k) => k === 's').length;
      m.marks = [];
      m.sunHits = 0;
      const combo: ComboKind = suns === 3 ? 'solar' : suns === 0 ? 'chill' : suns === 1 ? 'blood' : 'blue';
      this.combo(owner, t, combo);
      if (this.focus(owner, 'syzygy')) {
        m.marks.push(kind);
        this.side(owner).botPlan = null;
      }
    } else {
      m.marks.push(kind);
      this.sfx(owner, kind === 's' ? 'sparkle' : 'crystal-chime', t.x, kind === 's' ? 1.3 : 1, 0.35);
    }
    this.relayMarks(owner, t, m);
  }

  private relayMarks(owner: Owner, t: Fighter, m: MarkState): void {
    if (owner === 'player' && this.online && !this.owns(t)) this.send(`ecl-mr:${m.marks.join('')}:${m.sunHits}`);
  }

  private combo(owner: Owner, t: Fighter, kind: ComboKind): void {
    const now = this.now;
    const m = this.marksOf(owner, t);
    if (owner === 'player' && this.online && !this.owns(t)) this.send(`ecl-cb:${kind}`);
    this.comboFx(owner, kind, t.x, t.y);
    switch (kind) {
      case 'solar':
        for (const e of this.inRadius(owner, t.x, t.y, splashOf(this.fighter(owner), SOLAR_R))) this.hurt(owner, e, SOLAR_DMG, t.x, t.y, { aoe: true });
        m.sunburntUntil = now + SUNBURNT_MS;
        this.ignite(owner, t, FIRE_MS);
        break;
      case 'chill':
        this.slow(t, CHILL_SLOW, CHILL_MS);
        for (let i = 0; i < ICE_SHARDS; i++) this.spawnShard(owner, t, i * (TAU / ICE_SHARDS) + Math.random() * 0.3, false);
        break;
      case 'blood':
        this.slow(t, CHILL_SLOW, CHILL_MS);
        for (let i = 0; i < BLOOD_SHARDS; i++) this.spawnShard(owner, t, i * (TAU / BLOOD_SHARDS), true);
        break;
      case 'blue':
        m.blueUntil = now + BLUE_MS * t.statusDurMult;
        m.blueNext = now + FIRE_TICK_MS;
        break;
    }
  }

  private comboFx(owner: Owner, kind: ComboKind, x: number, y: number): void {
    const [c1, c2, snd] = kind === 'solar' ? [EC.flame, EC.sunLit, 'explosion-medium']
      : kind === 'chill' ? [EC.ice, EC.iceLit, 'ice-shatter']
        : kind === 'blood' ? [EC.blood, EC.bloodLit, 'dark-drain'] : [EC.blueFlame, EC.blueFlameLit, 'beam-fire'];
    this.addFx(owner, 'burst', x, y, { r: kind === 'solar' ? splashOf(this.fighter(owner), SOLAR_R) : 70, ms: 520, c1, c2, col: this.plain(owner) });
    this.sfx(owner, snd, x, 1, 0.6);
  }

  private spawnShard(owner: Owner, from: Fighter, ang: number, blood: boolean): void {
    this.shards.push({
      owner, x: from.x, y: from.y, vx: Math.cos(ang) * SHARD_SPEED * (blood ? 0.6 : 1), vy: Math.sin(ang) * SHARD_SPEED * (blood ? 0.6 : 1),
      born: this.now, blood, dmg: blood ? BLOOD_DMG : ICE_DMG, exclude: blood ? null : from, hit: new Set(), home: null,
    });
  }

  private tickShards(dt: number): void {
    const now = this.now;
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      const age = now - s.born;
      if (s.blood && age > 220) {
        // Blood shards turn and hunt.
        if (!s.home || !this.alive(s.home)) s.home = this.nearest(this.targetsOf(s.owner).filter((f) => !s.hit.has(f)), s.x, s.y, 600);
        if (s.home) {
          const want = Math.atan2(s.home.y - s.y, s.home.x - s.x);
          const cur = Math.atan2(s.vy, s.vx);
          const next = cur + Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(want - cur), -8 * dt, 8 * dt);
          const sp = Math.min(SHARD_SPEED * 1.1, Math.hypot(s.vx, s.vy) + 900 * dt);
          s.vx = Math.cos(next) * sp;
          s.vy = Math.sin(next) * sp;
        }
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      let dead = age > SHARD_LIFE_MS || !Phaser.Geom.Rectangle.Contains(this.api.bounds, s.x, s.y);
      for (const t of this.targetsOf(s.owner)) {
        if (t === s.exclude || s.hit.has(t)) continue;
        if (Math.hypot(t.x - s.x, t.y - s.y) > this.bodyR(t) + 6) continue;
        s.hit.add(t);
        this.hurt(s.owner, t, s.dmg, s.x, s.y);
        this.addFx(s.owner, 'ring', s.x, s.y, { r: 14, ms: 200, c1: s.blood ? EC.blood : EC.ice, c2: s.blood ? EC.bloodLit : EC.iceLit, col: this.plain(s.owner) });
        dead = true;
        break;
      }
      if (dead) this.shards.splice(i, 1);
    }
  }

  private tickMarks(): void {
    const now = this.now;
    for (const owner of BOTH) {
      for (const [t, m] of [...this.side(owner).marks]) {
        if (!t.active) { this.side(owner).marks.delete(t); continue; }
        if (m.marks.length && now >= m.until) { m.marks = []; m.sunHits = 0; this.relayMarks(owner, t, m); }
        if (now < m.fireUntil && now >= m.fireNext && this.alive(t)) {
          m.fireNext = now + FIRE_TICK_MS;
          const dealt = this.hurt(owner, t, m.fireStrong ? FIRE_DMG_STRONG : FIRE_DMG, t.x, t.y, { dot: true });
          // Mask of Light's solar fire burns away the health it takes.
          if (dealt > 0 && m.fireStrong) this.scorch(owner, t, dealt);
          if (Math.random() < 0.6) this.embers.push({ x: t.x + (Math.random() - 0.5) * 20, y: t.y + 10, born: now, ms: 500, blue: false, s: 1 });
        }
        if (now < m.blueUntil && now >= m.blueNext && this.alive(t)) {
          m.blueNext = now + FIRE_TICK_MS;
          const dealt = this.hurt(owner, t, BLUE_DMG, t.x, t.y, { dot: true, trueDmg: true });
          this.shield(owner, dealt);
          this.embers.push({ x: t.x + (Math.random() - 0.5) * 20, y: t.y + 10, born: now, ms: 520, blue: true, s: 1.1 });
        }
        const idle = !m.marks.length && !m.sunHits && now >= m.fireUntil && now >= m.blueUntil && now >= m.sunburntUntil && now >= m.vulnUntil;
        if (idle && m.scorchAcc < 1) this.side(owner).marks.delete(t);
      }
    }
  }

  // ── Passive: Temporal Shift ────────────────────────────────────────────────

  /** Right-click: swap forms (or, in Penumbra, flip to the other variant). */
  swap(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    if (now - s.lastSwapAt < SWAP_DEBOUNCE_MS) return;
    s.lastSwapAt = now;
    if (this.focus(owner, 'twilight') && now - s.primeUsedAt >= TWILIGHT_GAP_MS) s.primeUntil = now + TWILIGHT_PRIME_MS;
    const f = this.fighter(owner);
    if (s.variant) {
      s.variant = s.variant === 'knight' ? 'blood' : s.variant === 'blood' ? 'knight' : s.variant === 'foursun' ? 'frost' : 'foursun';
      this.sfx(owner, s.variant === 'blood' ? 'dark-drain' : s.variant === 'frost' ? 'ice-shatter' : 'holy-chord', f.x, 1.2, 0.45);
    } else {
      s.form = s.form === 'sun' ? 'moon' : 'sun';
      this.onFormSwapped(owner);
      this.sfx(owner, s.form === 'sun' ? 'beam-fire' : 'crystal-chime', f.x, 1.4, 0.4);
    }
    this.flare(owner);
    if (owner === 'player') this.send(`ecl-f:${s.form}:${s.variant ?? '-'}`);
  }

  /** What a form swap does to an attack in flight. */
  private onFormSwapped(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.barrage) s.barrage.swapped = true;
    const mv = s.move;
    if (!mv) return;
    if (mv.kind === 'flame' && s.form === 'moon') {
      // Path of Flame → stop and slam the swords into the ground.
      s.move = null;
      this.slam(owner, f.x, f.y, FLAME_SLAM_R, FLAME_SLAM_DMG * this.moveMult(owner), true);
    } else if (mv.kind === 'leap' && s.form === 'sun') {
      // Moonleap → stop and unleash a flurry over the area.
      s.move = { kind: 'flurry', at: this.now, x: f.x, y: f.y, done: 0 };
      this.sfx(owner, 'whoosh', f.x, 1.3, 0.5);
    }
  }

  // ── Click: Sun Strikes / Lunar Cleave ──────────────────────────────────────

  private strikeInterval(owner: Owner): number {
    const s = this.side(owner);
    const v = this.penumbra(owner);
    if (v) return v.interval;
    return s.form === 'sun' ? SUN_STRIKE_MS : MOON_STRIKE_MS;
  }

  strikeReady(owner: Owner): boolean { return this.now >= this.side(owner).strikeReadyAt; }

  busy(owner: Owner): boolean { const s = this.side(owner); return !!s.barrage || !!s.move; }

  doStrike(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || this.busy(owner)) return;
    if (this.simulates(owner) && !this.strikeReady(owner)) return;
    s.strikeReadyAt = this.now + this.strikeInterval(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const v = this.penumbra(owner);
    const av = this.avatar(owner);
    if (s.form === 'sun') {
      const range = SUN_STRIKE_RANGE * (v?.range ?? 1);
      const frost = s.variant === 'frost';
      const hits = frost ? this.inRadius(owner, f.x, f.y, range + 20) : this.inArc(owner, f.x, f.y, ang, range, SUN_STRIKE_ARC);
      const list = frost ? hits : hits.slice(0, 1).concat(s.variant === 'foursun' ? hits.slice(1, 2) : []);
      for (const t of list) {
        this.hurt(owner, t, this.focus(owner, 'syzygy') ? SYZYGY_SUN_DMG : SUN_STRIKE_DMG, f.x, f.y);
        this.sunHit(owner, t);
        if (s.mask?.sun && this.simulates(owner)) this.ignite(owner, t, MASK_IGNITE_MS);
        if (frost && this.simulates(owner)) this.slow(t, FROST_SLOW, FROST_SLOW_MS);
      }
      av?.play('punch', ang, 140);
      const jitter = (Math.random() - 0.5) * 0.6;
      this.addFx(owner, 'stab', f.x + Math.cos(ang) * 10, f.y + Math.sin(ang) * 10, {
        ang: ang + jitter, r: range + 6, ms: 140, c1: frost ? EC.ice : EC.flame, c2: frost ? EC.iceLit : EC.sunLit,
      });
      if (Math.random() < 0.5) this.sfx(owner, 'stab', f.x, 1.3 + Math.random() * 0.3, 0.28);
    } else {
      const range = MOON_STRIKE_RANGE * (v?.range ?? 1);
      for (const t of this.inArc(owner, f.x, f.y, ang, range, MOON_STRIKE_ARC)) {
        this.hurt(owner, t, this.focus(owner, 'syzygy') ? SYZYGY_MOON_DMG : MOON_STRIKE_DMG, f.x, f.y);
        this.addMark(owner, t, 'm');
        if (s.variant === 'knight') this.shield(owner, KNIGHT_SHIELD_PER_HIT);
      }
      av?.swing();
      av?.play('sweep', ang, 380);
      const blood = s.variant === 'blood';
      this.addFx(owner, 'slash', f.x, f.y, {
        ang, r: range, spread: MOON_STRIKE_ARC, ms: 300, c1: blood ? EC.blood : EC.moonDeep, c2: blood ? EC.bloodLit : EC.moonLit,
        width: v ? 1.5 : 1.1,
      });
      this.sfx(owner, 'slash', f.x, v ? 0.75 : 0.9, 0.6);
    }
  }

  // ── E: Barrage ─────────────────────────────────────────────────────────────

  doBarrage(owner: Owner, _tx: number, _ty: number): void {
    const s = this.side(owner);
    if (this.busy(owner) || !this.alive(this.fighter(owner))) return;
    s.barrage = {
      stage: 0, stageAt: this.now, entered: false, stageForm: s.form, stabs: 0, dashFrom: null, dashTo: null,
      swapped: false, finaleHit: false,
    };
    this.flare(owner);
  }

  private tickBarrage(owner: Owner): void {
    const s = this.side(owner);
    const b = s.barrage;
    if (!b) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) { s.barrage = null; return; }
    const now = this.now;
    const el = now - b.stageAt;
    const ang = this.aimAngle(owner);
    const av = this.avatar(owner);
    const tgt = this.nearest(this.targetsOf(owner), f.x, f.y);

    if (b.stage < BAR_STAGES) {
      if (!b.entered) {
        b.entered = true;
        // The bot swaps once early so its finale gets the swap bonus.
        if (this.botDriven(owner) && b.stage === 1 && !b.swapped) this.swap(owner);
        b.stageForm = s.form;
        b.stabs = 0;
        if (b.stageForm === 'moon') {
          for (const t of this.inArc(owner, f.x, f.y, ang, BAR_MOON_RANGE, MOON_STRIKE_ARC)) {
            this.hurt(owner, t, BAR_MOON_DMG, f.x, f.y);
            this.addMark(owner, t, 'm');
          }
          av?.swing();
          av?.play('sweep', ang, 260);
          this.addFx(owner, 'slash', f.x, f.y, { ang, r: BAR_MOON_RANGE, spread: MOON_STRIKE_ARC, ms: 300, c1: EC.moonDeep, c2: EC.moonLit, width: 1.3 });
          this.sfx(owner, 'slash', f.x, 0.8, 0.6);
        }
      }
      if (b.stageForm === 'sun' && el < BAR_STRIKE_MS) {
        const due = Math.min(BAR_SUN_STABS, Math.floor(el / (BAR_STRIKE_MS / BAR_SUN_STABS)) + 1);
        while (b.stabs < due) {
          b.stabs++;
          const hit = this.inArc(owner, f.x, f.y, ang, BAR_SUN_RANGE, SUN_STRIKE_ARC)[0];
          if (hit) { this.hurt(owner, hit, BAR_SUN_DMG, f.x, f.y); this.sunHit(owner, hit); }
          av?.play('punch', ang, 100);
          this.addFx(owner, 'stab', f.x + Math.cos(ang) * 8, f.y + Math.sin(ang) * 8, { ang: ang + (Math.random() - 0.5) * 0.7, r: BAR_SUN_RANGE, ms: 140, c1: EC.flame, c2: EC.sunLit });
          this.sfx(owner, 'stab', f.x, 1.2 + Math.random() * 0.4, 0.3);
        }
      }
      if (el >= BAR_STRIKE_MS && el < BAR_STRIKE_MS + BAR_DASH_MS) {
        if (!b.dashFrom) {
          const len = b.stageForm === 'sun' ? BAR_SUN_DASH : BAR_MOON_DASH;
          const room = tgt ? Math.max(0, Math.hypot(tgt.x - f.x, tgt.y - f.y) - 46) : len;
          const d = Math.min(len, room);
          b.dashFrom = { x: f.x, y: f.y };
          b.dashTo = { x: f.x + Math.cos(ang) * d, y: f.y + Math.sin(ang) * d };
          this.sfx(owner, 'whoosh', f.x, 1.4, 0.3);
        }
        const k = Phaser.Math.Easing.Quadratic.Out((el - BAR_STRIKE_MS) / BAR_DASH_MS);
        this.moveBody(f, b.dashFrom.x + (b.dashTo!.x - b.dashFrom.x) * k, b.dashFrom.y + (b.dashTo!.y - b.dashFrom.y) * k);
      }
      if (el >= BAR_STRIKE_MS + BAR_DASH_MS) {
        b.stage++;
        b.stageAt = now;
        b.entered = false;
        b.dashFrom = b.dashTo = null;
      }
      return;
    }

    // Finale.
    if (!b.entered) {
      b.entered = true;
      if (this.botDriven(owner) && tgt) {
        const want = this.npcFinaleForm(tgt);
        if (s.form !== want) { s.lastSwapAt = -1e9; this.swap(owner); }
      }
      av?.play(s.form === 'sun' ? 'dash' : 'slam', ang, FIN_END_MS);
    }
    if (!b.finaleHit && el >= FIN_WINDUP_MS) {
      b.finaleHit = true;
      const icy = b.swapped && s.form === 'sun';
      const fiery = b.swapped && s.form === 'moon';
      if (s.form === 'sun') {
        const hit = this.inArc(owner, f.x, f.y, ang, FIN_STAB_RANGE, 0.8)[0];
        if (hit) {
          this.hurt(owner, hit, FIN_STAB_DMG, f.x, f.y);
          if (this.simulates(owner)) this.marksOf(owner, hit).vulnUntil = now + VULN_MS;
          this.sunHit(owner, hit, 2);
          if (icy && this.simulates(owner)) this.slow(hit, FIN_ICE_SLOW, FIN_ICE_MS);
        }
        this.addFx(owner, 'stab', f.x, f.y, { ang, r: FIN_STAB_RANGE + 14, ms: 320, c1: icy ? EC.ice : EC.flame, c2: icy ? EC.iceLit : EC.sunLit, width: 2 });
        if (icy) this.addFx(owner, 'burst', f.x + Math.cos(ang) * 60, f.y + Math.sin(ang) * 60, { r: 40, ms: 420, c1: EC.ice, c2: EC.iceLit });
        this.sfx(owner, icy ? 'ice-shatter' : 'stab', f.x, 0.8, 0.7);
      } else {
        const cx = f.x + Math.cos(ang) * 40, cy = f.y + Math.sin(ang) * 40;
        this.slam(owner, cx, cy, FIN_SLAM_R, FIN_SLAM_DMG, true);
        if (fiery) {
          for (const t of this.inRadius(owner, cx, cy, splashOf(f, FIN_BOOM_R))) this.hurt(owner, t, FIN_BOOM_DMG, cx, cy, { aoe: true });
          this.addFx(owner, 'burst', cx, cy, { r: splashOf(f, FIN_BOOM_R), ms: 560, c1: EC.flame, c2: EC.flameLit });
          this.spawnCracks(owner, cx, cy, ang);
          this.sfx(owner, 'explosion-large', cx, 1, 0.6);
        }
      }
    }
    if (el >= FIN_END_MS) s.barrage = null;
  }

  /** A claymore slam: AoE damage, a lunar mark on everything it hits. */
  private slam(owner: Owner, x: number, y: number, baseR: number, dmg: number, mark: boolean): void {
    const r = splashOf(this.fighter(owner), baseR);
    for (const t of this.inRadius(owner, x, y, r)) {
      this.hurt(owner, t, dmg, x, y, { aoe: true });
      if (mark) this.addMark(owner, t, 'm');
    }
    this.avatar(owner)?.swing();
    this.addFx(owner, 'burst', x, y, { r, ms: 460, c1: EC.moonDeep, c2: EC.moonLit });
    this.addFx(owner, 'ring', x, y, { r: r * 1.1, ms: 600, c1: EC.moon, c2: EC.moonLit });
    this.sfx(owner, 'stone-slam', x, 0.9, 0.7);
    this.api.scene.cameras.main.shake(owner === 'player' ? 120 : 80, 0.004);
  }

  private spawnCracks(owner: Owner, x: number, y: number, ang: number): void {
    for (let i = 0; i < 4; i++) {
      const a = ang + (i - 1.5) * 0.9 + (Math.random() - 0.5) * 0.3;
      const pts: Pt[] = [{ x, y }];
      for (let j = 1; j <= 5; j++) {
        const d = (CRACK_LEN * j) / 5;
        const jag = (Math.random() - 0.5) * 22;
        pts.push(this.clamp(x + Math.cos(a) * d - Math.sin(a) * jag, y + Math.sin(a) * d + Math.cos(a) * jag, 4));
      }
      this.cracks.push({ owner, pts, born: this.now, nextTick: this.now + CRACK_TICK_MS });
    }
  }

  private tickCracks(): void {
    const now = this.now;
    this.cracks = this.cracks.filter((c) => now - c.born < CRACK_MS);
    for (const c of this.cracks) {
      if (now < c.nextTick) continue;
      c.nextTick = now + CRACK_TICK_MS;
      for (const t of this.targetsOf(c.owner)) {
        if ((this.crackHitAt.get(t) ?? 0) > now) continue;
        if (!this.nearPolyline(t.x, t.y, c.pts, CRACK_W + this.bodyR(t) * 0.5)) continue;
        this.crackHitAt.set(t, now + CRACK_TICK_MS - 10);
        this.hurt(c.owner, t, CRACK_DMG, t.x, t.y, { dot: true });
        this.embers.push({ x: t.x, y: t.y + 12, born: now, ms: 420, blue: false, s: 0.9 });
      }
    }
  }

  private nearPolyline(x: number, y: number, pts: Pt[], w: number): boolean {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const dx = b.x - a.x, dy = b.y - a.y;
      const len2 = dx * dx + dy * dy || 1;
      const k = Phaser.Math.Clamp(((x - a.x) * dx + (y - a.y) * dy) / len2, 0, 1);
      if (Math.hypot(a.x + dx * k - x, a.y + dy * k - y) <= w) return true;
    }
    return false;
  }

  // ── R: Mask of Light / Mask of Dusk ────────────────────────────────────────

  maskReady(owner: Owner, form = this.side(owner).form): boolean { return this.now >= this.side(owner).maskReadyAt[form]; }

  doMask(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const form = s.form;
    if (!this.alive(f)) return;
    if (this.simulates(owner) && !this.maskReady(owner, form)) return;
    const now = this.now;
    s.maskReadyAt[form] = now + this.maskCd(owner);
    if (!s.mask) s.mask = { sun: false, moon: false, hp: 0, max: 0, until: 0 };
    const m = s.mask;
    const add = this.maskHp(owner, form);
    if (form === 'sun' ? m.sun : m.moon) m.hp = Math.min(m.max, m.hp + add);
    else { m.max += add; m.hp += add; }
    if (form === 'sun') m.sun = true; else m.moon = true;
    m.until = now + MASK_MS;
    this.flare(owner);
    this.avatar(owner)?.play('flex');
    this.sfx(owner, form === 'sun' ? 'holy-chord' : 'crystal-chime', f.x, form === 'sun' ? 1.1 : 0.7, 0.55);
  }

  private breakMask(owner: Owner): void {
    const s = this.side(owner);
    if (!s.mask) return;
    if (this.focus(owner, 'masquerade')) s.shattered = [...(s.mask.sun ? ['s' as const] : []), ...(s.mask.moon ? ['m' as const] : [])];
    s.mask = null;
    const f = this.fighter(owner);
    if (!f) return;
    this.addFx(owner, 'burst', f.x, f.y, { r: 36, ms: 380, c1: EC.gold, c2: EC.duskLit });
    this.sfx(owner, 'crystal-shatter', f.x, 1, 0.55);
  }

  /** The mask soaks hits before every shield; the Dusk part takes true damage too. */
  private absorb(owner: Owner, amount: number, pierce: boolean): number {
    const m = this.side(owner).mask;
    if (!m || amount <= 0) return amount;
    if (pierce && !m.moon) return amount;
    const soak = Math.min(m.hp, amount);
    m.hp -= soak;
    if (soak > 0) Sfx.playAt('shield-absorb', this.fighter(owner).x, { rate: 1.2, volume: 0.5 });
    if (m.hp <= 0.01) this.breakMask(owner);
    return amount - soak;
  }

  private resistOf(owner: Owner): number {
    const s = this.side(owner);
    let r = 1;
    const m = s.mask;
    if (m?.moon && m.max > 0) {
      const broken = 1 - m.hp / m.max;
      r *= 1 - (DUSK_RESIST_MIN + (DUSK_RESIST_MAX - DUSK_RESIST_MIN) * broken);
      if (m.sun && s.form === 'moon') r *= BOTH_MOON_RESIST;
    }
    const v = this.penumbra(owner);
    if (v) r *= v.resist;
    return r;
  }

  private tickMasks(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (s.mask && (now >= s.mask.until || !this.isEcl(owner))) this.breakMask(owner);
      if (!f) continue;
      if (s.shattered) {
        // Off the hit that broke it, so one side's burst never lands inside the other's.
        const faces = s.shattered;
        s.shattered = null;
        const r = splashOf(f, MASQUERADE_R);
        this.addFx(owner, 'burst', f.x, f.y, { r, ms: 480, c1: EC.gold, c2: EC.duskLit });
        for (const t of this.inRadius(owner, f.x, f.y, r)) {
          this.hurt(owner, t, MASQUERADE_DMG, f.x, f.y, { aoe: true });
          for (const k of faces) this.addMark(owner, t, k);
        }
      }
      if (this.isEcl(owner) && this.owns(f)) {
        if (!this.absorbing.has(f)) {
          f.eclipseMaskAbsorb = (amt, pierce) => this.absorb(owner, amt, pierce);
          this.absorbing.add(f);
        }
      }
      if (this.isEcl(owner)) {
        f.eclipseIncomingMult = this.resistOf(owner);
        this.resisting.add(f);
      }
      // The owner tells the other side how much mask is left (the replica's resist reads it).
      if (owner === 'player' && this.online && this.isEcl('player')) {
        const m = s.mask;
        const msg = m ? `${m.sun ? 's' : ''}${m.moon ? 'm' : ''}:${Math.round(m.hp)}:${Math.round(m.max)}` : '-:0:0';
        if (msg !== s.maskSent) { s.maskSent = msg; this.send(`ecl-mk:${msg}`); }
      }
    }
  }

  // ── F: Path of Flame / Moonleap ────────────────────────────────────────────

  doPath(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (this.busy(owner) || !this.alive(f)) return;
    if (s.form === 'sun') {
      const pts = this.flamePath(f.x, f.y, tx, ty);
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
      s.move = { kind: 'flame', pts, cum, dist: 0, hitAt: new Map(), lastTrail: 0 };
      this.sfx(owner, 'beam-fire', f.x, 1.2, 0.5);
      this.avatar(owner)?.play('dash');
    } else {
      const ang = Math.atan2(ty - f.y, tx - f.x);
      const d = Math.min(LEAP_MAX, Math.hypot(tx - f.x, ty - f.y));
      const to = this.clamp(f.x + Math.cos(ang) * d, f.y + Math.sin(ang) * d);
      s.move = { kind: 'leap', phase: 'charge', at: this.now, fx: f.x, fy: f.y, tx: to.x, ty: to.y };
      this.sfx(owner, 'beam-charge', f.x, 0.8, 0.5);
    }
    this.flare(owner);
  }

  /** A wild route to the target: a weaving line with a loop-de-loop in the middle. */
  private flamePath(x0: number, y0: number, tx: number, ty: number): Pt[] {
    const ang = Math.atan2(ty - y0, tx - x0);
    const d = Math.min(FLAME_MAX, Math.max(80, Math.hypot(tx - x0, ty - y0)));
    const cos = Math.cos(ang), sin = Math.sin(ang), px = -sin, py = cos;
    const pts: Pt[] = [];
    const side = Math.random() < 0.5 ? -1 : 1;
    const loopAt = 0.5, loopR = 34;
    const N = 40;
    for (let i = 0; i <= N; i++) {
      const k = i / N;
      const along = k * d;
      const weave = Math.sin(k * Math.PI * 3) * 46 * side * Math.sin(k * Math.PI);
      pts.push(this.clamp(x0 + cos * along + px * weave, y0 + sin * along + py * weave));
      if (Math.abs(k - loopAt) < 0.5 / N) {
        // The loop: a full circle hanging off the route.
        const cx = x0 + cos * along + px * (weave + loopR * side), cy = y0 + sin * along + py * (weave + loopR * side);
        const start = Math.atan2(-py * side, -px * side);
        for (let j = 1; j <= 16; j++) {
          const a = start + side * (j / 16) * TAU;
          pts.push(this.clamp(cx + Math.cos(a) * loopR, cy + Math.sin(a) * loopR));
        }
      }
    }
    return pts;
  }

  private tickMove(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const mv = s.move;
    if (!mv) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) { s.move = null; return; }
    const now = this.now;

    if (mv.kind === 'flame') {
      mv.dist += FLAME_SPEED * dt;
      const total = mv.cum[mv.cum.length - 1];
      const d = Math.min(total, mv.dist);
      let i = 1;
      while (i < mv.cum.length - 1 && mv.cum[i] < d) i++;
      const seg = mv.cum[i] - mv.cum[i - 1] || 1;
      const k = (d - mv.cum[i - 1]) / seg;
      const p = { x: mv.pts[i - 1].x + (mv.pts[i].x - mv.pts[i - 1].x) * k, y: mv.pts[i - 1].y + (mv.pts[i].y - mv.pts[i - 1].y) * k };
      this.moveBody(f, p.x, p.y);
      const fx = this.owns(f) ? f.x : p.x, fy = this.owns(f) ? f.y : p.y;
      if (mv.dist - mv.lastTrail >= 18) {
        mv.lastTrail = mv.dist;
        this.embers.push({ x: fx + (Math.random() - 0.5) * 10, y: fy + 10, born: now, ms: 700, blue: false, s: 1.2 });
      }
      for (const t of this.inRadius(owner, fx, fy, FLAME_TOUCH)) {
        if ((mv.hitAt.get(t) ?? 0) > now) continue;
        mv.hitAt.set(t, now + FLAME_HIT_CD);
        this.hurt(owner, t, FLAME_DMG, fx, fy);
        this.sunHit(owner, t);
        if (s.mask?.sun && this.simulates(owner)) this.ignite(owner, t, MASK_IGNITE_MS);
      }
      // The bot slams the moment it is on top of its target.
      if (this.botDriven(owner)) {
        const tg = this.nearest(this.targetsOf(owner), fx, fy, 60);
        if (tg && mv.dist > 80) { s.lastSwapAt = -1e9; this.swap(owner); return; }
      }
      if (mv.dist >= total) s.move = null;
      return;
    }

    if (mv.kind === 'leap') {
      if (mv.phase === 'charge') {
        if (this.owns(f)) this.moveBody(f, mv.fx, mv.fy);
        if (this.botDriven(owner)) {
          // The target walked up to the bot: shred it where it stands instead of leaping away.
          const tg = this.nearest(this.targetsOf(owner), f.x, f.y, FLURRY_R - 10);
          if (tg && now - mv.at > 300) { s.lastSwapAt = -1e9; this.swap(owner); return; }
        }
        if (now - mv.at >= LEAP_CHARGE_MS) {
          mv.phase = 'air';
          mv.at = now;
          mv.fx = f.x; mv.fy = f.y;
          this.avatar(owner)?.play('slam', Math.atan2(mv.ty - mv.fy, mv.tx - mv.fx), LEAP_AIR_MS + 120);
          this.sfx(owner, 'whoosh', f.x, 0.7, 0.6);
        }
        return;
      }
      const k = Math.min(1, (now - mv.at) / LEAP_AIR_MS);
      const e = Phaser.Math.Easing.Sine.InOut(k);
      this.moveBody(f, mv.fx + (mv.tx - mv.fx) * e, mv.fy + (mv.ty - mv.fy) * e);
      if (k >= 1) {
        s.move = null;
        this.slam(owner, mv.tx, mv.ty, LEAP_R, LEAP_DMG, true);
      }
      return;
    }

    // Flurry: slashes all over the area.
    const k = (now - mv.at) / FLURRY_MS;
    const due = Math.min(FLURRY_N, Math.floor(k * FLURRY_N) + 1);
    while (mv.done < due) {
      mv.done++;
      const a = Math.random() * TAU, r = Math.random() * splashOf(this.fighter(owner), FLURRY_R) * 0.8;
      const sx = mv.x + Math.cos(a) * r, sy = mv.y + Math.sin(a) * r;
      this.addFx(owner, 'slash', sx, sy, { ang: Math.random() * TAU, r: 34, spread: 1.1, ms: 240, c1: EC.flame, c2: EC.sunLit, width: 1.2 });
      for (const t of this.inRadius(owner, mv.x, mv.y, splashOf(this.fighter(owner), FLURRY_R))) {
        this.hurt(owner, t, FLURRY_DMG * this.moveMult(owner), mv.x, mv.y, { aoe: true });
        this.sunHit(owner, t);
      }
      this.avatar(owner)?.play('punch', a, 90);
      this.sfx(owner, 'slash', mv.x, 1.3 + Math.random() * 0.3, 0.35);
    }
    if (k >= 1) s.move = null;
  }

  // ── Q: Penumbra ────────────────────────────────────────────────────────────

  doPenumbra(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    s.penumbraUntil = this.now + PENUMBRA_MS;
    s.variant = s.form === 'moon' ? 'knight' : 'foursun';
    s.strikeReadyAt = 0;
    this.flare(owner);
    this.avatar(owner)?.play('raise');
    this.addFx(owner, 'burst', f.x, f.y, { r: 90, ms: 700, c1: s.form === 'moon' ? EC.moon : EC.sun, c2: s.form === 'moon' ? EC.iceLit : EC.flameLit });
    this.sfx(owner, 'roar', f.x, s.form === 'moon' ? 0.7 : 1.1, 0.7);
  }

  private tickPenumbra(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (s.variant && (now >= s.penumbraUntil || !this.isEcl(owner))) {
        s.variant = null;
        s.penumbraUntil = 0;
        this.sfx(owner, 'status-expire', this.fighter(owner)?.x ?? 0, 1, 0.4);
      }
    }
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.slowed) f.eclipseSlowMult = 1;
    for (const f of this.slows.keys()) f.eclipseSlowMult = 1;
    for (const f of this.absorbing) f.eclipseMaskAbsorb = null;
    for (const f of this.resisting) f.eclipseIncomingMult = 1;
    this.sides = { player: makeSide(), npc: makeSide() };
    this.fx = [];
    this.shards = [];
    this.cracks = [];
    this.embers = [];
    this.slows.clear();
    this.slowed.clear();
    this.absorbing.clear();
    this.resisting.clear();
    this.crackHitAt.clear();
    this.prevRight = false;
    this.barsForm = null;
    this.t = 0;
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
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.4);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new EclipseAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isEcl('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isEcl('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isEcl('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isEcl('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { const g = f as Fighter | null; av.update(delta, g?.x ?? 0, g?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      if (av instanceof EclipseAvatar) {
        av.form = s.form;
        av.variant = s.variant;
        av.sunMask = !!s.mask?.sun;
        av.moonMask = !!s.mask?.moon;
      }
      av.setFacing(this.aimAngle(owner));
      av.setMastered(false);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  private idle(): boolean {
    if (this.isEcl('player') || this.isEcl('npc')) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    if (this.fx.length || this.shards.length || this.cracks.length || this.embers.length || this.slows.size) return false;
    if (this.absorbing.size || this.resisting.size) return false;
    return !BOTH.some((o) => this.side(o).marks.size);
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
    this.releaseStale();
    this.tickPenumbra();
    this.tickMasks();
    for (const owner of BOTH) {
      if (!this.isEcl(owner)) { this.side(owner).barrage = null; this.side(owner).move = null; continue; }
      this.tickBarrage(owner);
      this.tickMove(owner, dt);
    }
    this.tickMarks();
    this.tickShards(dt);
    this.tickCracks();
    this.tickSlows();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.embers = this.embers.filter((e) => now - e.born < e.ms);
    this.relabelBars();
    this.draw();
    this.updateAvatars(delta);
  }

  /** Hooks left on a body that stopped being Eclipse are taken back off. */
  private releaseStale(): void {
    for (const f of [...this.absorbing]) {
      const owner: Owner | null = f === this.api.player ? 'player' : f === this.api.npc ? 'npc' : null;
      if (owner && this.isEcl(owner) && this.owns(f)) continue;
      f.eclipseMaskAbsorb = null;
      this.absorbing.delete(f);
    }
    for (const f of [...this.resisting]) {
      const owner: Owner | null = f === this.api.player ? 'player' : f === this.api.npc ? 'npc' : null;
      if (owner && this.isEcl(owner)) continue;
      f.eclipseIncomingMult = 1;
      this.resisting.delete(f);
    }
  }

  /** The tray shows the live form's names and descriptions. */
  private relabelBars(): void {
    if (!this.isEcl('player')) { this.barsForm = null; return; }
    const form = this.side('player').form;
    if (this.barsForm === form) return;
    this.barsForm = form;
    const abs = this.api.player.element.abilities;
    this.api.abilityBars.forEach((bar) => {
      const text = ECLIPSE_FORM_TEXT[bar.abilityId]?.[form];
      const ab = abs.find((a) => a.id === bar.abilityId);
      if (!text || !ab) return;
      bar.lbl?.setText(`${ab.displayKey}  ${text.name}`);
      bar.desc?.setText(text.description);
    });
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    gg.clear();
    ag.clear();
    const now = this.now;
    const t = this.t;

    for (const c of this.cracks) {
      const k = (now - c.born) / CRACK_MS;
      drawCrack(gg, this.col(c.owner), c.pts, k < 0.8 ? 1 : (1 - k) / 0.2, Math.sin(t * 20 + c.born) * 0.5 + 0.5);
    }
    for (const e of this.embers) {
      const k = (now - e.born) / e.ms;
      drawFlame(gg, this.plain('player'), e.x, e.y, e.s * (1 - k * 0.6), 1 - k, t, e.blue);
    }

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      const f = this.fighter(owner);
      // Moonleap: the charge ring, then a shadow at the landing spot.
      if (s.move?.kind === 'leap' && f) {
        if (s.move.phase === 'charge') {
          drawCharge(gg, col, f.x, f.y, Math.min(1, (now - s.move.at) / LEAP_CHARGE_MS), t);
          gg.lineStyle(1.5, col(EC.moonLit), 0.35);
          gg.strokeCircle(s.move.tx, s.move.ty, splashOf(this.fighter(owner), LEAP_R));
        } else {
          gg.fillStyle(col(EC.night), 0.35);
          gg.fillEllipse(s.move.tx, s.move.ty + 8, 60, 20);
        }
      }
      // Burning and marked foes.
      for (const [tg, m] of s.marks) {
        if (!this.alive(tg)) continue;
        if (now < m.fireUntil && Math.random() < 0.25) this.embers.push({ x: tg.x + (Math.random() - 0.5) * 24, y: tg.y + 12, born: now, ms: 380, blue: false, s: m.fireStrong ? 1.2 : 0.9 });
        if (now < m.blueUntil && Math.random() < 0.3) this.embers.push({ x: tg.x + (Math.random() - 0.5) * 24, y: tg.y + 12, born: now, ms: 420, blue: true, s: 1.1 });
        if (now < m.sunburntUntil) {
          ag.lineStyle(2, col(EC.sunLit), 0.5 + 0.3 * Math.sin(t * 12));
          ag.strokeCircle(tg.x, tg.y, this.bodyR(tg) + 6);
        }
        if (now < m.vulnUntil) {
          ag.lineStyle(1.5, col(EC.flame), 0.6);
          ag.strokeCircle(tg.x, tg.y, this.bodyR(tg) + 10);
        }
        if (m.marks.length || m.sunHits) drawMarks(ag, this.plain(owner), tg.x, tg.y - this.bodyR(tg) - 30, m.marks, t, m.sunHits, this.sunHitsNeeded(owner));
      }
      if (now < s.primeUntil && f && this.alive(f)) {
        ag.lineStyle(2, col(EC.sunLit), 0.55 + 0.3 * Math.sin(t * 16));
        ag.strokeCircle(f.x, f.y, this.bodyR(f) + 7);
      }
      // Mask health over the wearer.
      if (s.mask && f && this.alive(f)) {
        const w = 38, k = s.mask.max > 0 ? s.mask.hp / s.mask.max : 0;
        const y = f.y - this.bodyR(f) - 22;
        ag.fillStyle(col(EC.night), 0.7);
        ag.fillRect(f.x - w / 2 - 1, y - 1, w + 2, 5);
        ag.fillStyle(this.plain(owner)(s.mask.moon ? (s.mask.sun ? EC.gold : EC.duskLit) : EC.gold), 0.95);
        ag.fillRect(f.x - w / 2, y, w * k, 3);
      }
    }

    for (const sh of this.shards) {
      drawShard(ag, this.plain(sh.owner), sh.x, sh.y, Math.atan2(sh.vy, sh.vx), sh.blood ? EC.blood : EC.ice, sh.blood ? EC.bloodLit : EC.iceLit);
    }
    for (const e of this.fx) {
      const k = Math.min(1, (now - e.born) / e.ms);
      const col = e.col;
      if (e.kind === 'slash') drawSlashArc(ag, col, e.x, e.y, e.ang, e.r, e.spread, k, e.c1, e.c2, e.width);
      else if (e.kind === 'stab') drawStab(ag, col, e.x, e.y, e.ang, e.r * (0.6 + 0.4 * Math.min(1, k * 3)), k, e.c1, e.c2);
      else if (e.kind === 'burst') drawBurst(ag, col, e.x, e.y, e.r, k, e.c1, e.c2, e.seed);
      else {
        ag.lineStyle(3 * (1 - k) + 0.5, col(e.c2), 0.8 * (1 - k));
        ag.strokeCircle(e.x, e.y, e.r * (0.5 + 0.5 * k));
      }
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isEcl('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const s = this.side('player');

    // Temporal Shift.
    const right = pointer.rightButtonDown();
    if (right && !this.prevRight) this.swap('player');
    this.prevRight = right;

    if (pointer.leftButtonDown() && !this.busy('player') && this.strikeReady('player')) p.castAbility(ECLIPSE_ID.strike, ctx());
    if (just(eKey) && !this.busy('player')) p.castAbility(ECLIPSE_ID.barrage, ctx());
    if (just(rKey)) {
      if (this.maskReady('player')) p.castAbility(ECLIPSE_ID.mask, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
    if (just(fKey) && !this.busy('player')) p.castAbility(ECLIPSE_ID.path, ctx());
    if (just(qKey) && !s.variant) p.castAbility(ECLIPSE_ID.penumbra, ctx());
  }

  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  private speedMult(who: Owner): number {
    const f = this.fighter(who);
    if (!this.alive(f)) return 1;
    let m = f.eclipseSlowMult;
    if (this.isEcl(who)) m *= this.penumbra(who)?.speed ?? 1;
    return m;
  }

  /** Mid-Barrage, mid-dash and mid-leap the kit moves the body. */
  playerVelocity(): { vx: number; vy: number } | null {
    return this.isEcl('player') && this.busy('player') ? { vx: 0, vy: 0 } : null;
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    return !!n && this.isEcl('npc') && this.owns(n) && this.busy('npc');
  }

  getBarRatio(abilityId: string, time: number): number | null {
    if (!this.isEcl('player')) return null;
    const s = this.side('player');
    if (abilityId === ECLIPSE_ID.strike && s.form === 'moon') {
      const iv = this.strikeInterval('player');
      return Phaser.Math.Clamp(1 - (s.strikeReadyAt - time) / iv, 0, 1);
    }
    if (abilityId === ECLIPSE_ID.mask) {
      return Phaser.Math.Clamp(1 - (s.maskReadyAt[s.form] - time) / this.maskCd('player'), 0, 1);
    }
    if (abilityId === ECLIPSE_ID.penumbra && s.variant) return Math.max(0, s.penumbraUntil - time) / PENUMBRA_MS;
    return null;
  }

  /** Online pseudo-casts: anything `ecl-`. They describe the sender's Eclipse — our `npc` side — or our own body. */
  replayNet(id: string): boolean {
    if (!id.startsWith('ecl-')) return false;
    const [head, ...rest] = id.split(':');
    const s = this.side('npc');
    const me = this.api.player;
    switch (head) {
      case 'ecl-f': {
        const form = rest[0] === 'moon' ? 'moon' : 'sun';
        const variant = (['knight', 'blood', 'foursun', 'frost'] as const).find((v) => v === rest[1]) ?? null;
        if (form !== s.form) { s.form = form; this.onFormSwapped('npc'); }
        if (variant && s.variant) s.variant = variant;
        this.flare('npc');
        break;
      }
      case 'ecl-sl':
        if (me) this.slow(me, Phaser.Math.Clamp((Number(rest[0]) || 0) / 100, 0, 0.9), Phaser.Math.Clamp(Number(rest[1]) || 0, 0, 6000));
        break;
      case 'ecl-sc': {
        const amt = Math.round(Number(rest[0]) || 0);
        if (me && amt > 0 && amt < 200) me.reduceMaxHp(amt);
        break;
      }
      case 'ecl-mr': {
        if (!me) break;
        const m = this.marksOf('npc', me);
        m.marks = [...(rest[0] ?? '')].filter((c): c is MarkKind => c === 's' || c === 'm').slice(0, 3);
        m.sunHits = Phaser.Math.Clamp(Number(rest[1]) || 0, 0, 4);
        m.until = this.now + MARK_MS;
        break;
      }
      case 'ecl-cb': {
        if (!me) break;
        const kind = (['solar', 'chill', 'blood', 'blue'] as const).find((k) => k === rest[0]);
        if (!kind) break;
        this.comboFx('npc', kind, me.x, me.y);
        const m = this.marksOf('npc', me);
        if (kind === 'solar') { m.sunburntUntil = this.now + SUNBURNT_MS; m.fireUntil = this.now + FIRE_MS; m.fireNext = Infinity; }
        if (kind === 'blue') { m.blueUntil = this.now + BLUE_MS; m.blueNext = Infinity; }
        break;
      }
      case 'ecl-mk': {
        const flags = rest[0] ?? '-';
        const hp = Number(rest[1]) || 0, max = Number(rest[2]) || 0;
        if (flags === '-' || max <= 0) { if (this.focus('npc', 'masquerade')) this.breakMask('npc'); s.mask = null; }
        else s.mask = { sun: flags.includes('s'), moon: flags.includes('m'), hp, max, until: this.now + MASK_MS };
        break;
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Marks → combos: the bot picks a combo for each series of marks and swaps to whichever form
  //     lays the mark it still needs (`npcWantForm`): blue flame when it wants shield, blood moon
  //     to stop a runner, solar when a mask of light can follow up, chill otherwise.
  //   Sunburnt → claymore: while the target takes true damage, the bot swaps to moon and cleaves.
  //   Mask of Light → burns: the bot masks up before a solar blast so the burn scorches.
  //   Both masks: with one mask on, it swaps and puts on the other (125 health, both bonuses).
  //   Barrage swap: it swaps once mid-Barrage and ends on sun (icy stab) against a runner, on moon
  //     (exploding slam + cracks) up close (`npcFinaleForm`).
  //   Path of Flame → slam: it swaps to moon the moment the dash reaches the target.
  //   Moonleap → flurry: a target that walks up during the charge gets the sun flurry instead.
  //   Penumbra: the knight when hurt, the four-armed form otherwise; Bloodmoon to finish a weak
  //     target, Frostsun when the bot itself is low.

  /** The combo the bot is building on a target, picked when the marks are empty. Side-effect free. */
  npcPlan(target: Fighter, self: Fighter): ComboKind {
    const s = this.side('npc');
    if (s.botPlan) return s.botPlan;
    if (self.hp / self.maxHp < 0.55) return 'blue';
    if (this.api.speedMultOf(target) > 1.05) return 'blood';
    if (s.mask?.sun || this.maskReady('npc', 'sun')) return 'solar';
    return 'chill';
  }

  /** The form whose mark the plan still needs (or moon during a sunburn). Side-effect free. */
  npcWantForm(target: Fighter, self: Fighter): EclipseForm {
    const m = this.side('npc').marks.get(target);
    if (m && this.now < m.sunburntUntil) return 'moon';
    const plan = this.npcPlan(target, self);
    const need: Record<ComboKind, MarkKind[]> = { solar: ['s', 's', 's'], chill: ['m', 'm', 'm'], blood: ['m', 'm', 's'], blue: ['s', 's', 'm'] };
    const have = m?.marks ?? [];
    if (have.length >= 3) return this.side('npc').form;
    const left = [...need[plan]];
    for (const k of have) { const i = left.indexOf(k); if (i >= 0) left.splice(i, 1); }
    // Moon marks land every hit, sun marks every five: build the slow ones first.
    if (left.includes('s')) return 'sun';
    if (left.includes('m')) return 'moon';
    return this.side('npc').form;
  }

  /** Which form the bot wants Barrage's finale in: icy stab for a runner, exploding slam up close. Side-effect free. */
  npcFinaleForm(target: Fighter): EclipseForm {
    const f = this.api.npc;
    return Math.hypot(target.x - f.x, target.y - f.y) > 120 || this.api.speedMultOf(target) > 1.05 ? 'sun' : 'moon';
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const self = b.self;
    const tgt = b.target;
    const s = this.side('npc');
    const now = this.now;
    if (this.busy('npc')) return null;
    const m = s.marks.get(tgt);
    if (!m || (!m.marks.length && !m.sunHits)) { s.botPlan = null; s.botPlan = this.npcPlan(tgt, self); }
    const swapReady = now - s.lastSwapAt > 350;

    if (!b.skipSpecials) {
      // Penumbra.
      if (!s.variant && b.dist < 220 && self.getCooldownRatio(ECLIPSE_ID.penumbra) >= 1) {
        const want: EclipseForm = b.hpRatio < 0.5 ? 'moon' : 'sun';
        if (s.form !== want && swapReady) { this.swap('npc'); return null; }
        const c = cast(ECLIPSE_ID.penumbra);
        if (c) return c;
      }
      if (s.variant && swapReady) {
        const tHp = tgt.hp / tgt.maxHp;
        if (s.variant === 'knight' && tHp < 0.35) this.swap('npc');
        else if (s.variant === 'foursun' && b.hpRatio < 0.35) this.swap('npc');
      }
      // Masks: Light before a solar blast, then the other one for the pair.
      if (!s.variant) {
        const solarSoon = !!m && m.marks.filter((k) => k === 's').length >= 2;
        if (!s.mask && this.maskReady('npc') && (b.dist < 260 || solarSoon)) {
          const c = cast(ECLIPSE_ID.mask);
          if (c) return c;
        }
        if (s.mask && !(s.mask.sun && s.mask.moon) && b.dist < 260) {
          const other: EclipseForm = s.mask.sun ? 'moon' : 'sun';
          if (this.maskReady('npc', other)) {
            if (s.form !== other && swapReady) { this.swap('npc'); return null; }
            if (s.form === other) { const c = cast(ECLIPSE_ID.mask); if (c) return c; }
          }
        }
      }
      // Path of Flame / Moonleap to close a gap.
      if (b.dist > 220 && b.dist < 440 && self.getCooldownRatio(ECLIPSE_ID.path) >= 1) {
        const c = cast(ECLIPSE_ID.path, tgt.x, tgt.y);
        if (c) return c;
      }
      // Barrage up close.
      if (b.dist < 110 && self.getCooldownRatio(ECLIPSE_ID.barrage) >= 1) {
        const c = cast(ECLIPSE_ID.barrage, tgt.x, tgt.y);
        if (c) return c;
      }
    }

    if (this.focus('npc', 'twilight')) {
      // Twilight: swap as soon as the bonus is back and there is someone to spend it on.
      if (b.dist < MOON_STRIKE_RANGE && swapReady && now >= s.primeUntil && now - s.primeUsedAt >= TWILIGHT_GAP_MS) { this.swap('npc'); return null; }
    } else if (!s.variant && swapReady) {
      // Marks → combos.
      const want = this.npcWantForm(tgt, self);
      if (want !== s.form) { this.swap('npc'); return null; }
    }

    const reach = (s.form === 'sun' ? SUN_STRIKE_RANGE : MOON_STRIKE_RANGE) * (this.penumbra('npc')?.range ?? 1);
    if (b.dist > reach * 0.8) b.moveToward(tgt.x, tgt.y, reach * 0.6);
    else b.stop();
    if (b.dist < reach + 20 && this.strikeReady('npc')) {
      const c = cast(ECLIPSE_ID.strike, tgt.x, tgt.y);
      if (c) return c;
    }
    return null;
  }
}
