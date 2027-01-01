import Phaser from 'phaser';
import { Fighter, splashOf, type DamageOpts } from '../../entities/Fighter';
import type { RegisteredProjectile } from '../../combat/ProjectileRegistry';
import { Sfx } from '../../audio';
import { BaseAvatar } from './ElementVisuals';
import { MYTH, star } from './MythVisuals';
import {
  ARMS, creepingStone, eyeOfHorus, gazeCone, guardWall, mjolnir, statue as paintStatue, stoneShard, sunOrb,
} from './MythArmsVisuals';
import type { MythKit } from './MythKit';

/**
 * Myth's four carried legends, both sides mirrored:
 *
 * - **Mjolnir** (Click): a hammer on a boomerang loop that passes exactly through the cursor, with a
 *   thunder blast on everyone round whoever it strikes.
 * - **Excalibur** (E, held): blocks what comes from the front, banks it, and pays it back as cuts.
 * - **Gorgon's Head** (R): a cone that turns whoever keeps looking at it to stone. R again puts it away; the stone breaks to damage.
 * - **Eye of Horus** (F): purges its user and looses a slow spiral of suns.
 *
 * `MythKit` owns the crowd, the guns and the mastery, and lends this class its damage, stuns and relays.
 */

type Owner = 'player' | 'npc';
const BOTH: Owner[] = ['player', 'npc'];
const FIGHTER_R = 20;
const wrap = Phaser.Math.Angle.Wrap;

// Mjolnir
export const HAMMER_DMG = 16;
export const HAMMER_BACK_DMG = 10;
export const HAMMER_BLAST_DMG = 10;
export const HAMMER_BLAST_R = 90;
const HAMMER_R = 17;
const HAMMER_MIN = 140;
export const HAMMER_MAX = 360;
const HAMMER_BOW = 0.28;
// Excalibur
export const GUARD_MS = 2500;
export const GUARD_HALF = Phaser.Math.DegToRad(75);
export const GUARD_SPEED = 0.55;
/** Damage blocked per extra cut, and the most cuts there can be. */
export const BANK_PER_CUT = 12;
export const CUT_MAX = 8;
export const CUT_DMG = 9;
const CUT_GAP_MS = 95;
const CUT_REACH = 120;
const CUT_REACH_BANKED = 50;
const CUT_HALF = Phaser.Math.DegToRad(62);
const LUNGE = 190;
// Gorgon's Head
export const GORGON_MS = 3000;
export const GAZE_HALF = Phaser.Math.DegToRad(28);
export const GAZE_R = 260;
export const GAZE_MS = 900;
/** Out of the cone with at least this much gaze: half stone, and slowed for it. */
const HALF_TURNED_MS = 300;
const LOOK_HALF = Phaser.Math.DegToRad(80);
export const STONE_MS = 3500;
export const STONE_HP = 25;
export const SHATTER_DMG = 20;
const SHARDS = 10;
export const SHARD_DMG = 7;
const SHARD_SPEED = 430;
const SHARD_RANGE = 270;
export const STONE_SLOW_MS = 2600;
// Eye of Horus
export const SUNS = 10;
export const SUN_DMG = 8;
const SUN_R = 9;
const SUN_FROM = 34;
const SUN_OUT = 62;
const SUN_MS = 4200;
const EYE_MS = 1100;

// Focuses. Stormcaller keeps the id it had as Morningstar.
const STORM_DMG = 20;
const STORM_BLAST_R = 130;
const STORM_GUARD_MS = 1500;
const DUEL_GUARD_MS = 3500;
const DUEL_CUT = 12;
const DUEL_HAMMER = 11;
const DUEL_SHARD_GAP_MS = 600;

interface Hammer {
  owner: Owner; x: number; y: number; px: number; py: number;
  ox: number; oy: number; ang: number; reach: number; bow: 1 | -1;
  born: number; dur: number; until: number;
  out: Set<Fighter>; back: Set<Fighter>; trail: { x: number; y: number }[];
  reg: RegisteredProjectile;
}
interface Sun { owner: Owner; x: number; y: number; ang: number; r: number; born: number; until: number; seed: number; reg: RegisteredProjectile }
interface Statue {
  owner: Owner; t: Fighter; hp: number; born: number; until: number; wall: number; jolt: number; seed: number;
  /** The opponent's machine holds the real one: this copy is only a picture. */
  display: boolean;
}
interface StoneShard { owner: Owner; x: number; y: number; vx: number; vy: number; rot: number; gone: number; from: Fighter; until: number; seed: number }
interface Flurry { left: number; n: number; nextAt: number; power: number }

interface ArmSide {
  bow: 1 | -1;
  guardUntil: number; guardAt: number; bank: number; flash: number; lastBlockAt: number; lastShardAt: number;
  flurry: Flurry | null;
  gorgonUntil: number;
  gaze: Map<Fighter, number>;
  /** Already turned by this head: one statue a body each time it is brought out, or breaking it would only restart the stun. */
  turned: Set<Fighter>;
  eyeAt: number;
}
const makeSide = (): ArmSide => ({
  bow: 1, guardUntil: 0, guardAt: 0, bank: 0, flash: 0, lastBlockAt: 0, lastShardAt: 0, flurry: null, gorgonUntil: 0, gaze: new Map(), turned: new Set(), eyeAt: -Infinity,
});

export class MythArms {
  private hammers: Hammer[] = [];
  private suns: Sun[] = [];
  private statues: Statue[] = [];
  private shards: StoneShard[] = [];
  private sides: Record<Owner, ArmSide> = { player: makeSide(), npc: makeSide() };
  /** Bodies wearing this kit's `mythBlock`. */
  private guarded = new Set<Fighter>();

  /** A body in stone has no hands or eyes of its own: its rig is shrunk out of sight under the statue. */
  private hideRig = (x: number, y: number): number => (this.statues.some((s) => Math.abs(s.t.x - x) < 4 && Math.abs(s.t.y - y) < 4) ? 0.02 : 1);

  constructor(private k: MythKit) {}

  /** Called at the start of every match; a scene restart clears the shared list. */
  hook(): void { BaseAvatar.rigScalers.add(this.hideRig); this.k.api.scene.events.once('shutdown', () => BaseAvatar.rigScalers.delete(this.hideRig)); }

  reset(): void {
    for (const h of this.hammers) this.k.api.projectileRegistry.remove(h.reg);
    for (const s of this.suns) this.k.api.projectileRegistry.remove(s.reg);
    this.hammers = []; this.suns = []; this.statues = []; this.shards = [];
    this.sides = { player: makeSide(), npc: makeSide() };
    this.guarded.clear();
    this.hook();
  }

  live(): boolean {
    return this.hammers.length + this.suns.length + this.statues.length + this.shards.length + this.guarded.size > 0
      || BOTH.some((o) => this.sides[o].guardUntil > 0 || this.sides[o].flurry !== null || this.sides[o].gorgonUntil > 0);
  }

  // ── Click: Mjolnir ────────────────────────────────────────────────────────

  hammerOut(owner: Owner): boolean { return this.hammers.some((h) => h.owner === owner); }

  throwHammer(owner: Owner, tx: number, ty: number): void {
    const { k } = this;
    const f = k.fighter(owner), s = this.sides[owner];
    if (!k.alive(f) || k.side(owner).destinyLive || s.guardUntil > 0 || s.flurry) { k.refund(f, 'myth-mjolnir'); return; }
    if (this.hammerOut(owner)) {
      // A replica's copy can lag a throw behind: the new one is the truth.
      if (!k.isReplica(owner)) { k.refund(f, 'myth-mjolnir'); return; }
      for (const h of this.hammers.filter((q) => q.owner === owner)) this.dropHammer(h);
    }
    k.aimAt(owner, tx, ty);
    const b = k.api.bounds;
    const ax = Phaser.Math.Clamp(tx, b.x + 14, b.right - 14), ay = Phaser.Math.Clamp(ty, b.y + 14, b.bottom - 14);
    const ang = Math.atan2(ay - f.y, ax - f.x);
    const reach = Phaser.Math.Clamp(Math.hypot(ax - f.x, ay - f.y), HAMMER_MIN, HAMMER_MAX);
    s.bow = -s.bow as 1 | -1;
    const dur = Phaser.Math.Clamp(reach * 3.05, 520, 1100);
    const h: Hammer = {
      owner, x: f.x, y: f.y, px: f.x, py: f.y, ox: f.x, oy: f.y, ang, reach, bow: s.bow, born: k.now, dur, until: k.now + dur,
      out: new Set(), back: new Set(), trail: [],
      reg: { owner, getX: () => h.x, getY: () => h.y, damage: this.hammerDamage(owner), steal: () => { this.hammers = this.hammers.filter((q) => q !== h); } },
    };
    k.api.projectileRegistry.add(h.reg);
    this.hammers.push(h);
    k.avatar(owner)?.play('punch', ang, 260);
  }

  private hammerDamage(owner: Owner): number {
    return this.k.focus(owner, 'morningstar') ? STORM_DMG : this.k.focus(owner, 'duelist') ? DUEL_HAMMER : HAMMER_DMG;
  }

  private dropHammer(h: Hammer): void {
    this.k.api.projectileRegistry.remove(h.reg);
    this.hammers = this.hammers.filter((q) => q !== h);
  }

  private tickHammers(): void {
    const { k } = this, now = k.now;
    for (const h of [...this.hammers]) {
      const f = k.fighter(h.owner);
      const u = (now - h.born) / h.dur;
      if (u >= 1 || now >= h.until || !k.alive(f)) {
        this.dropHammer(h);
        if (u >= 1 && k.alive(f)) { k.fx(h.owner).ring(f.x, f.y, 8, 26, 200, ARMS.bolt, 2, 9); Sfx.playAt('hit-light', f.x, { rate: 0.7, volume: 0.35 }); }
        continue;
      }
      // Out through the point aimed at, then home to wherever its thrower has got to.
      const home = Math.max(0, (u - 0.5) * 2);
      const cx = h.ox + (f.x - h.ox) * home, cy = h.oy + (f.y - h.oy) * home;
      const along = h.reach * Math.sin(Math.PI * u), side = h.bow * HAMMER_BOW * h.reach * Math.sin(TAU * u);
      const b = k.api.bounds;
      h.px = h.x; h.py = h.y;
      h.x = Phaser.Math.Clamp(cx + Math.cos(h.ang) * along - Math.sin(h.ang) * side, b.x + 8, b.right - 8);
      h.y = Phaser.Math.Clamp(cy + Math.sin(h.ang) * along + Math.cos(h.ang) * side, b.y + 8, b.bottom - 8);
      h.trail.unshift({ x: h.x, y: h.y });
      if (h.trail.length > 9) h.trail.pop();
      const struck = u < 0.5 ? h.out : h.back;
      for (const t of k.foes(h.owner)) {
        if (struck.has(t) || segDist(t.x, t.y, h.px, h.py, h.x, h.y) > HAMMER_R + this.r(t)) continue;
        struck.add(t);
        this.thunder(h.owner, t, h.x, h.y, u < 0.5 ? this.hammerDamage(h.owner) : HAMMER_BACK_DMG);
      }
    }
  }

  /** The hammer strikes `t`, and the blast takes everyone else near it. */
  private thunder(owner: Owner, t: Fighter, x: number, y: number, dmg: number): void {
    const { k } = this;
    const r = splashOf(k.fighter(owner), k.focus(owner, 'morningstar') ? STORM_BLAST_R : HAMMER_BLAST_R);
    k.fx(owner).thunder(x, y, r);
    k.api.spawnHitFlash(t.x, t.y, k.col(owner)(ARMS.bolt));
    const near = k.foes(owner).filter((o) => o !== t && Math.hypot(o.x - x, o.y - y) <= r + this.r(o));
    k.hit(owner, t, dmg);
    for (const o of near) { k.fx(owner).arc(x, y, o.x, o.y); k.hit(owner, o, HAMMER_BLAST_DMG, { aoe: true }); }
    k.shake(90, 0.003);
    Sfx.playAt('zap', x, { rate: 0.8, volume: 0.75 });
    Sfx.playAt('hit-heavy', x, { rate: 0.9, volume: 0.6 });
  }

  // ── E: Excalibur ──────────────────────────────────────────────────────────

  guarding(owner: Owner): boolean { return this.sides[owner].guardUntil > this.k.now; }
  cutting(owner: Owner): boolean { return this.sides[owner].flurry !== null; }
  private guardMs(owner: Owner): number {
    return this.k.focus(owner, 'duelist') ? DUEL_GUARD_MS : this.k.focus(owner, 'morningstar') ? STORM_GUARD_MS : GUARD_MS;
  }
  guardLeft(owner: Owner): number { return Phaser.Math.Clamp((this.sides[owner].guardUntil - this.k.now) / this.guardMs(owner), 0, 1); }
  guardAge(owner: Owner): number { return this.k.now - this.sides[owner].guardAt; }
  sinceBlock(owner: Owner): number { return this.k.now - Math.max(this.sides[owner].lastBlockAt, this.sides[owner].guardAt); }
  bankOf(owner: Owner): number { return this.sides[owner].bank; }
  cutsFor(bank: number): number { return Math.min(CUT_MAX, 1 + Math.floor(bank / BANK_PER_CUT)); }
  private power(bank: number): number { return Phaser.Math.Clamp(bank / (BANK_PER_CUT * (CUT_MAX - 1)), 0, 1); }

  raise(owner: Owner, tx: number, ty: number): void {
    const { k } = this;
    const f = k.fighter(owner), s = this.sides[owner];
    if (!k.alive(f) || k.side(owner).destinyLive || s.guardUntil > 0) { k.refund(f, 'myth-excalibur'); return; }
    k.aimAt(owner, tx, ty);
    s.flurry = null;
    s.guardAt = k.now; s.guardUntil = k.now + this.guardMs(owner);
    s.bank = 0; s.flash = 0; s.lastBlockAt = 0;
    const av = k.avatar(owner);
    av?.setBlade(true); av?.setEye(true); av?.setHold('brace');
    k.fx(owner).ring(f.x, f.y, 12, 44, 260, MYTH.gold, 2.5, 9);
  }

  /** Let go of E, or the clock ran out: the blade gives back what it drank. `cuts` is what a relay says it held. */
  release(owner: Owner, cuts?: number): void {
    const { k } = this;
    const f = k.fighter(owner), s = this.sides[owner];
    if (s.guardUntil <= 0 && cuts === undefined) return;
    s.guardUntil = 0;
    k.avatar(owner)?.setHold(null);
    if (!k.alive(f)) { this.sheathe(owner); return; }
    const n = cuts ?? this.cutsFor(s.bank);
    if (cuts !== undefined) s.bank = (cuts - 1) * BANK_PER_CUT;
    else k.relay(owner, `myth-excal-end:${n}`);
    s.flurry = { left: n, n: 0, nextAt: k.now, power: this.power(s.bank) };
    const a = k.aimAngle(owner);
    if (k.up(owner, 'e')) k.addRift(owner, f.x + Math.cos(a) * 36, f.y + Math.sin(a) * 36, f.x + Math.cos(a) * 150, f.y + Math.sin(a) * 150);
  }

  /** Put it away with nothing paid back (the guns are coming out, or the match is over). */
  sheathe(owner: Owner): void {
    const s = this.sides[owner];
    s.guardUntil = 0; s.flurry = null; s.bank = 0;
    const av = this.k.avatar(owner);
    av?.setHold(null); av?.setBlade(false); av?.setEye(this.k.masteryOn(owner));
  }

  private tickBlade(delta: number): void {
    const { k } = this, now = k.now;
    for (const owner of BOTH) {
      const s = this.sides[owner], f = k.fighter(owner);
      s.flash = Math.max(0, s.flash - delta / 220);
      if (s.guardUntil > 0 && (!k.alive(f) || (now >= s.guardUntil + (k.isReplica(owner) ? 400 : 0)))) this.release(owner);
      const fl = s.flurry;
      if (!fl) continue;
      if (!k.alive(f)) { this.sheathe(owner); continue; }
      const a = k.aimAngle(owner), reach = CUT_REACH + CUT_REACH_BANKED * fl.power;
      if (!k.isReplica(owner) && now >= f.highGravityUntil && f.stunnedUntil <= Date.now()) {
        const near = k.nearestFoe(owner, f.x, f.y, 52);
        k.body(f).setVelocity(near ? 0 : Math.cos(a) * LUNGE, near ? 0 : Math.sin(a) * LUNGE);
      }
      if (now < fl.nextAt) continue;
      if (fl.left <= 0) { this.sheathe(owner); continue; }
      fl.left--; fl.n++;
      fl.nextAt = now + CUT_GAP_MS;
      k.fx(owner).cut(f.x, f.y, a + (fl.n % 2 ? 0.1 : -0.1), reach, fl.n % 2 ? 1 : -1, fl.power);
      k.avatar(owner)?.play('sweep', a, 110);
      Sfx.playAt('slash', f.x, { rate: 0.8 + fl.n * 0.07, volume: 0.7 });
      for (const t of k.foes(owner)) {
        const d = Math.hypot(t.x - f.x, t.y - f.y), r = this.r(t);
        if (d > reach + r || Math.abs(wrap(Math.atan2(t.y - f.y, t.x - f.x) - a)) > CUT_HALF + r / Math.max(r, d)) continue;
        k.hit(owner, t, k.focus(owner, 'duelist') ? DUEL_CUT : CUT_DMG);
        k.excaliburStat(owner);
        k.api.spawnHitFlash(t.x, t.y, k.col(owner)(MYTH.gold));
      }
      if (fl.left === 0) fl.nextAt = now + 180;
    }
  }

  // ── What stands between a hit and a body ──────────────────────────────────

  /** `Fighter.mythBlock`: stone takes the hit whole; so does the blade, from the front. Answers with what is left. */
  private take(f: Fighter, amount: number, opts?: DamageOpts): number {
    const { k } = this;
    const st = this.statues.find((q) => q.t === f && !q.display);
    if (st) {
      st.hp -= amount; st.jolt = 1;
      Sfx.playAt('rock-throw', f.x, { rate: 1.4, volume: 0.5 });
      if (st.hp <= 0) this.shatter(st);
      return 0;
    }
    const owner = k.ownerOf(f);
    if (!owner || !this.guarding(owner) || opts?.dot || opts?.fireDot) return amount;
    const from = this.hitFrom(owner, f, opts);
    if (from !== null && Math.abs(wrap(from - k.aimAngle(owner))) > GUARD_HALF) return amount;
    const s = this.sides[owner];
    s.bank += amount; s.flash = 1; s.lastBlockAt = k.now;
    if (k.focus(owner, 'duelist') && k.now - s.lastShardAt >= DUEL_SHARD_GAP_MS) { s.lastShardAt = k.now; k.giveShard(owner); }
    if (owner === 'player') k.api.recordMasteryStat('parries', 1);
    const a = from ?? k.aimAngle(owner);
    k.fx(owner).clang(f.x + Math.cos(a) * 42, f.y + Math.sin(a) * 42, a);
    Sfx.playAt('shield-block', f.x, { rate: 0.9 + 0.4 * this.power(s.bank), volume: 0.9 });
    return 0;
  }

  /** The direction a hit came from: the shot that is touching, else whoever is named, else the nearest foe. */
  private hitFrom(owner: Owner, f: Fighter, opts?: DamageOpts): number | null {
    const shot = this.k.nearestShot(owner, 50);
    if (shot) return Math.atan2(shot.y - f.y, shot.x - f.x);
    if (opts?.sourceX !== undefined && opts.sourceY !== undefined) return Math.atan2(opts.sourceY - f.y, opts.sourceX - f.x);
    const src = opts?.source as { x?: number; y?: number } | undefined;
    if (src && (src as unknown) !== f && typeof src.x === 'number' && typeof src.y === 'number') return Math.atan2(src.y - f.y, src.x - f.x);
    const foe = this.k.nearestFoe(owner, f.x, f.y);
    return foe ? Math.atan2(foe.y - f.y, foe.x - f.x) : null;
  }

  /** Hang the block on exactly the bodies that need it. */
  private tickBlocks(): void {
    const { k } = this, want = new Set<Fighter>();
    for (const o of BOTH) { const f = k.fighter(o); if (this.guarding(o) && !k.isReplica(o) && k.alive(f)) want.add(f); }
    for (const st of this.statues) if (!st.display) want.add(st.t);
    for (const f of this.guarded) if (!want.has(f)) { f.mythBlock = null; this.guarded.delete(f); }
    for (const f of want) if (!this.guarded.has(f)) { f.mythBlock = (n, o) => this.take(f, n, o); this.guarded.add(f); }
  }

  // ── R: the Gorgon's head ──────────────────────────────────────────────────

  gorgonLive(owner: Owner): boolean { return this.sides[owner].gorgonUntil > this.k.now; }
  gorgonLeft(owner: Owner): number { return Phaser.Math.Clamp((this.sides[owner].gorgonUntil - this.k.now) / GORGON_MS, 0, 1); }
  statueOf(owner: Owner): { t: Fighter; until: number; born: number; hp: number } | null { return this.statues.find((s) => s.owner === owner) ?? null; }
  isStone(f: Fighter): boolean { return this.statues.some((s) => s.t === f); }

  unveil(owner: Owner, tx: number, ty: number): void {
    const { k } = this;
    const f = k.fighter(owner), s = this.sides[owner];
    if (!k.alive(f) || k.side(owner).destinyLive || s.guardUntil > 0) { k.refund(f, 'myth-gorgon'); return; }
    k.aimAt(owner, tx, ty);
    s.gorgonUntil = k.now + GORGON_MS;
    s.gaze.clear();
    s.turned.clear();
    k.avatar(owner)?.setGorgon(true);
    k.fx(owner).ring(f.x, f.y, 10, 60, 360, ARMS.gaze, 3, 9);
  }

  /** R again: the head goes away early (`tickGaze` clears up after it). Whoever is already stone stays stone. */
  lower(owner: Owner): boolean {
    if (!this.gorgonLive(owner)) return false;
    this.sides[owner].gorgonUntil = this.k.now;
    this.k.relay(owner, 'myth-gorgon-end');
    return true;
  }

  /** The head is out with nobody left for it to turn: everyone still standing against it has been stone already. */
  gazeSpent(owner: Owner): boolean {
    const s = this.sides[owner];
    return this.gorgonLive(owner) && s.turned.size > 0 && this.k.foes(owner).every((t) => s.turned.has(t));
  }

  /** Is `t` facing the head? A player by their cursor, an online opponent by the facing they send, a bot unless it is walking away. */
  private looking(owner: Owner, t: Fighter): boolean {
    const { k } = this, f = k.fighter(owner);
    const to = Math.atan2(f.y - t.y, f.x - t.x);
    if (t === k.api.player) {
      const p = k.api.scene.input.activePointer;
      return Math.abs(wrap(Math.atan2(p.worldY - t.y, p.worldX - t.x) - to)) <= LOOK_HALF;
    }
    if (k.api.isOnline && t === k.api.npc) return Math.abs(wrap(t.facingAngle - to)) <= LOOK_HALF;
    const v = k.body(t)?.velocity;
    return !v || Math.hypot(v.x, v.y) < 30 || Math.abs(wrap(Math.atan2(v.y, v.x) - to)) <= Phaser.Math.DegToRad(115);
  }

  private tickGaze(delta: number): void {
    const { k } = this;
    for (const owner of BOTH) {
      const s = this.sides[owner], f = k.fighter(owner);
      if (s.gorgonUntil <= 0) continue;
      const on = this.gorgonLive(owner) && k.alive(f) && !k.side(owner).destinyLive;
      const a = k.aimAngle(owner);
      const seen = new Set<Fighter>();
      if (on) {
        for (const t of k.foes(owner)) {
          if (t.unstoppable || this.isStone(t)) continue;
          const d = Math.hypot(t.x - f.x, t.y - f.y), r = this.r(t);
          if (d > GAZE_R + r || Math.abs(wrap(Math.atan2(t.y - f.y, t.x - f.x) - a)) > GAZE_HALF + Math.atan(r / Math.max(1, d))) continue;
          seen.add(t);
          if (s.turned.has(t)) continue;
          const g = Math.max(0, (s.gaze.get(t) ?? 0) + (this.looking(owner, t) ? delta : -delta * 0.6));
          s.gaze.set(t, g);
          if (g >= GAZE_MS && !(k.isReplica(owner) && t === k.api.player)) { s.gaze.delete(t); s.turned.add(t); this.petrify(owner, t); }
        }
      }
      // Whoever got out of it half turned is slowed by what stone they took on.
      for (const [t, g] of s.gaze) {
        if (seen.has(t)) continue;
        s.gaze.delete(t);
        if (g >= HALF_TURNED_MS) this.slow(owner, t);
      }
      if (!on) { s.gorgonUntil = 0; s.gaze.clear(); k.avatar(owner)?.setGorgon(false); }
    }
  }

  private slow(owner: Owner, t: Fighter): void {
    if (!this.k.alive(t) || t.unstoppable || (this.k.isReplica(owner) && t === this.k.api.player)) return;
    t.mythStoneSlowUntil = Math.max(t.mythStoneSlowUntil, Date.now() + STONE_SLOW_MS * t.statusDurMult);
  }

  petrify(owner: Owner, t: Fighter, display = false): void {
    const { k } = this;
    if (!k.alive(t) || this.isStone(t)) return;
    if (!display) {
      if (t.unstoppable) return;
      k.stun(owner, t, STONE_MS);
      k.body(t)?.setVelocity(0, 0);
      if (k.api.isOnline && t === k.api.npc) k.relay(owner, 'myth-stone');
    }
    this.statues.push({ owner, t, hp: STONE_HP, born: k.now, until: k.now + STONE_MS, wall: t.stunnedUntil, jolt: 1, seed: Math.random() * 999, display });
    k.fx(owner).petrified(t.x, t.y);
    Sfx.playAt('stone-rise', t.x, { rate: 0.8, volume: 0.9 });
    k.shake(120, 0.003);
  }

  /** An online opponent's statue broke on their machine: so does the picture of it here. */
  shatterAll(owner: Owner): void {
    for (const s of this.statues.filter((q) => q.owner === owner)) this.shatter(s);
  }

  shatter(st: Statue): void {
    const { k } = this, { t, owner } = st;
    if (!this.statues.includes(st)) return;
    this.statues = this.statues.filter((q) => q !== st);
    this.free(st);
    if (!st.display && k.api.isOnline && t === k.api.npc) k.relay(owner, 'myth-stone-break');
    k.fx(owner).shattered(t.x, t.y);
    Sfx.playAt('explosion-medium', t.x, { rate: 1.2, volume: 0.8 });
    Sfx.playAt('shield-break', t.x, { rate: 0.7, volume: 0.9 });
    k.shake(180, 0.006);
    const a0 = Math.random() * TAU;
    for (let i = 0; i < SHARDS; i++) {
      const a = a0 + (i / SHARDS) * TAU;
      this.shards.push({ owner, x: t.x + Math.cos(a) * 16, y: t.y + Math.sin(a) * 16, vx: Math.cos(a) * SHARD_SPEED, vy: Math.sin(a) * SHARD_SPEED, rot: a, gone: 0, from: t, until: k.now + 2000, seed: i * 3.7 });
    }
    if (st.display) return;
    k.hit(owner, t, SHATTER_DMG);
    this.slow(owner, t);
  }

  /** Let go of the body: only the stun this statue put there. */
  private free(st: Statue): void {
    const { k } = this, { t } = st;
    if (st.display || t.stunnedUntil <= st.wall) { t.stunnedUntil = Math.min(t.stunnedUntil, Date.now()); t.disarmedUntil = Math.min(t.disarmedUntil, Date.now()); }
    k.side(st.owner).stunHeld.delete(t);
    if (!st.display) { t.mythBlock = null; this.guarded.delete(t); }
  }

  private tickStatues(delta: number): void {
    const { k } = this, dt = delta / 1000;
    for (const st of [...this.statues]) {
      st.jolt = Math.max(0, st.jolt - dt * 5);
      const freed = !st.display && st.t.stunnedUntil <= Date.now();
      if (k.alive(st.t) && !freed && k.now < st.until) continue;
      this.statues = this.statues.filter((q) => q !== st);
      this.free(st);
      if (!k.alive(st.t)) continue;
      k.fx(st.owner).crumble(st.t.x, st.t.y);
      this.slow(st.owner, st.t);
      Sfx.playAt('rock-throw', st.t.x, { rate: 0.7, volume: 0.6 });
    }
    this.shards = this.shards.filter((sh) => {
      const px = sh.x, py = sh.y;
      sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.rot += dt * 9; sh.gone += SHARD_SPEED * dt;
      if (sh.gone > SHARD_RANGE || k.now >= sh.until || k.offArena(sh.x, sh.y)) return false;
      for (const t of k.foes(sh.owner)) {
        if (t === sh.from || segDist(t.x, t.y, px, py, sh.x, sh.y) > 7 + this.r(t)) continue;
        k.hit(sh.owner, t, SHARD_DMG);
        k.fx(sh.owner).chips(sh.x, sh.y, 5);
        return false;
      }
      return true;
    });
  }

  // ── F: the Eye of Horus ───────────────────────────────────────────────────

  openEye(owner: Owner): void {
    const { k } = this, f = k.fighter(owner), s = this.sides[owner];
    if (!k.alive(f) || k.side(owner).destinyLive) { k.refund(f, 'myth-horus'); return; }
    s.eyeAt = k.now;
    if (!k.isReplica(owner)) k.api.purgeDebuffs(f);
    const a0 = k.aimAngle(owner);
    for (let i = 0; i < SUNS; i++) {
      const sun: Sun = {
        owner, x: f.x, y: f.y, ang: a0 + (i / SUNS) * TAU, r: SUN_FROM, born: k.now, until: k.now + SUN_MS, seed: i * 2.3,
        reg: { owner, getX: () => sun.x, getY: () => sun.y, damage: SUN_DMG, steal: () => { this.suns = this.suns.filter((q) => q !== sun); } },
      };
      k.api.projectileRegistry.add(sun.reg);
      this.suns.push(sun);
    }
    k.avatar(owner)?.play('raise', undefined, 700);
    k.fx(owner).sunburst(f.x, f.y);
    k.shake(120, 0.003);
  }

  private tickSuns(delta: number): void {
    const { k } = this, dt = delta / 1000;
    this.suns = this.suns.filter((s) => {
      const f = k.fighter(s.owner);
      let keep = k.alive(f) && k.now < s.until;
      if (keep) {
        s.r += SUN_OUT * dt;
        // About 200px a second along the ring however wide it is.
        s.ang += (210 / (s.r + 30)) * dt;
        s.x = f.x + Math.cos(s.ang) * s.r; s.y = f.y + Math.sin(s.ang) * s.r;
        for (const t of k.foes(s.owner)) {
          if (Math.hypot(t.x - s.x, t.y - s.y) > SUN_R + this.r(t)) continue;
          k.hit(s.owner, t, SUN_DMG);
          k.fx(s.owner).sunHit(s.x, s.y);
          Sfx.playAt('hit-light', s.x, { rate: 1.4, volume: 0.45 });
          keep = false;
          break;
        }
      }
      if (!keep) k.api.projectileRegistry.remove(s.reg);
      return keep;
    });
  }

  // ── Frame ─────────────────────────────────────────────────────────────────

  private r(t: Fighter): number { return FIGHTER_R * (t.sizeMult || 1); }

  update(delta: number): void {
    this.tickHammers();
    this.tickBlade(delta);
    this.tickGaze(delta);
    this.tickStatues(delta);
    this.tickSuns(delta);
    this.tickBlocks();
  }

  private paintOne(g: Phaser.GameObjects.Graphics, st: Statue, t: number): void {
    paintStatue(g, this.k.col(st.owner), st.t.x, st.t.y, this.r(st.t) + 2, st.hp / STONE_HP, (st.until - this.k.now) / STONE_MS, st.jolt, st.seed, t);
  }
  /** `f`'s statue on its own, for the first-person view's picture of it. */
  paintStone(g: Phaser.GameObjects.Graphics, f: Fighter, t: number): void {
    const st = this.statues.find((q) => q.t === f);
    if (st) this.paintOne(g, st, t);
  }

  speedMult(owner: Owner): number { return this.guarding(owner) ? GUARD_SPEED : 1; }

  paintGround(g: Phaser.GameObjects.Graphics, t: number): void {
    const { k } = this;
    for (const owner of BOTH) {
      const s = this.sides[owner], f = k.fighter(owner);
      if (!this.gorgonLive(owner) || !k.alive(f)) continue;
      const a = Math.min(1, (GORGON_MS - (s.gorgonUntil - k.now)) / 160) * Math.min(1, (s.gorgonUntil - k.now) / 200);
      gazeCone(g, k.col(owner), f.x, f.y, k.aimAngle(owner), GAZE_HALF, GAZE_R, a, t);
    }
  }

  paintAir(g: Phaser.GameObjects.Graphics, t: number): void {
    const { k } = this;
    for (const owner of BOTH) {
      const s = this.sides[owner], f = k.fighter(owner), col = k.col(owner);
      for (const [q, gaze] of s.gaze) if (k.alive(q)) creepingStone(g, col, q.x, q.y, this.r(q) + 2, gaze / GAZE_MS, t);
      if (!k.alive(f)) continue;
      if (this.guarding(owner)) {
        guardWall(g, col, f.x, f.y, k.aimAngle(owner), GUARD_HALF, this.guardLeft(owner), this.power(s.bank), s.flash, t);
      }
      const eye = k.now - s.eyeAt;
      if (eye < EYE_MS) {
        const u = eye / EYE_MS;
        eyeOfHorus(g, col, f.x, f.y - 62 - u * 10, 0.62 + 0.14 * Math.min(1, u * 5), Math.sin(Math.min(1, u * 5) * Math.PI / 2) * (u > 0.8 ? (1 - u) * 5 : 1), u > 0.75 ? (1 - u) * 4 : 1, t);
      }
    }
    for (const st of this.statues) if (k.alive(st.t) && !k.inView()) this.paintOne(g, st, t);
    for (const sh of this.shards) stoneShard(g, k.col(sh.owner), sh.x, sh.y, sh.rot, 1, sh.seed);
    for (const s of this.suns) {
      const a = Math.min(1, (s.until - k.now) / 400), col = k.col(s.owner);
      for (let i = 1; i <= 4; i++) {
        const b = s.ang - i * 0.05 - i * 5 / (s.r + 10), f = k.fighter(s.owner);
        g.fillStyle(col(ARMS.sun), a * (0.4 - i * 0.08)); g.fillCircle(f.x + Math.cos(b) * (s.r - i), f.y + Math.sin(b) * (s.r - i), 6 - i);
      }
      sunOrb(g, col, s.x, s.y, s.ang + Math.PI / 2, SUN_R, a, t, s.seed);
    }
    for (const h of this.hammers) {
      const col = k.col(h.owner);
      h.trail.forEach((p, i) => {
        if (i === 0) return;
        const q = h.trail[i - 1], a = 1 - i / h.trail.length;
        g.lineStyle(13 * a, col(ARMS.bolt), a * 0.3); g.lineBetween(p.x, p.y, q.x, q.y);
        g.lineStyle(3.5 * a, col(ARMS.boltHot), a * 0.7); g.lineBetween(p.x, p.y, q.x, q.y);
      });
      if (h.trail.length > 4) star(g, h.trail[4].x, h.trail[4].y, 5, col(ARMS.boltHot), 0.7, { points: 4, rot: t * 8 });
      mjolnir(g, col, h.x, h.y, (k.now - h.born) / 48 * h.bow, 1.05, 1, 1, t);
    }
  }
}

const TAU = Math.PI * 2;
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const u = l2 === 0 ? 0 : Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
  return Math.hypot(px - ax - dx * u, py - ay - dy * u);
}
