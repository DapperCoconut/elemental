import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { BodySection } from '../../entities/BodySection';
import { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { PLASMA, PlasmaAura, PlasmaAuraStyle, PlasmaAvatar, PlasmaColorFn, PlasmaFx, Pt, arcBolt, plasmaBead } from './PlasmaVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const PLASMA_ELEMENT_ID = 'plasma';
export const PLASMA_ID = {
  click: 'plasma-phaser',
  e: 'plasma-current',
  r: 'plasma-unstable-charge',
  f: 'plasma-chaos-blades',
  q: 'plasma-pure-chaos',
};
export const PLASMORB_ID = 'plasmorb';

// ── Passive: Innate Instability ───────────────────────────────────────────────
const UNSTABLE_MS = 2000;
/** From the press. The old dodge was 0.28s of safety a second; 2s in 7 is the same share. */
const UNSTABLE_CD = 7000;
const SELF_BANK = 25;
const RESIST_STEP = 0.03;
const RESIST_MAX = 0.4;
/** What its own plasma does to the Plasma player, against what it does to anyone else. */
const SELF_SHARE = 0.6;

// ── Click: the phasers ────────────────────────────────────────────────────────
const PULSE_MS = 160;
const PULSE_PULL = 185;
const TRI_R = 20;
const TRI_VMAX = 640;
const TRI_DRAG = 2.2;
const TRI_BOUNCE = 0.72;
const TRI_DMG_LO = 8;
const TRI_DMG_HI = 18;
const TRI_HIT_CD = 550;
const TRI_RESPAWN = 3000;
/** Click+: Finicky Phasers. */
const FINICKY_RANGE = 270;
const FINICKY_ACCEL = 270;

// ── E: Plasma Current ─────────────────────────────────────────────────────────
const SPREAD_MIN = 95;
const SPREAD_MAX = 230;
const SPREAD_MS = 1000;
const CURRENT_SPEED = 300;
const CURRENT_MS = 12000;
const CURRENT_TICK = 50;
const CURRENT_DMG = 2;
const CURRENT_OVER_DMG = 3;
const CURRENT_HALF = 18;
const CURRENT_GRACE = 700;
const CURRENT_MAX = 2;
const COLLAPSE_DMG = 10;
const COLLAPSE_R = 70;
const BOOST_MS = 7000;
const BOOST_PULL = [1, 1.6, 2.1];
const ZAP_GAP = [0, 900, 600];
const ZAP_DMG = [0, 7, 11];
const ZAP_RANGE = 200;

// ── R: Unstable Charge ────────────────────────────────────────────────────────
const CHARGE_MS = 2000;
const DASH_SPEED = 1050;
const DASH_PAST = 230;
const DASH_DMG = 35;

// ── F: Chaos Blades ───────────────────────────────────────────────────────────
const BLADE_N = 3;
const BLADE_SPEED = 540;
const BLADE_DMG = 9;
const BLADE_PIVOTS = 3;
const BLADE_PIVOT_MS = 2000;
const BLADE_HIT_CD = 700;
const BLADE_CAP = 14;
const CHAOS_MS = 2000;
/** F+: the saw. */
const SAW_MS = 8000;
const SAW_BIG_MS = 16000;
const SAW_R = [0, 44, 70];
const SAW_TICK = 200;
const SAW_DMG = 4;

// ── Q: Pure CHAOS! ────────────────────────────────────────────────────────────
const STORM_MS = 20000;
const VOLLEYS = 5;
const VOLLEYS_UP = 8;
/** From the phaser, not from you. It was 280. */
const VOLLEY_RANGE = 160;
const SEEK_DMG = 8;
const SEEK_SELF = 5;
const SEEK_STRONG = 1.6;
const FINAL_CHARGE = 1200;
const FINAL_SPEED = 780;
const FINAL_DRAG = 0.45;
const FINAL_HIT = 1.6;

// ── Mastery ───────────────────────────────────────────────────────────────────
/** How long the walls take to finish closing in. */
const WALL_MS = 120000;
const WALL_PAD = 32;
const WALL_FINAL_HALF = 80;
const WALL_DMG = 5;
const WALL_CD = 1000;

const ORB_CD = 14000;
const ORB_SPEED = 430;
const ORB_FLY = 1700;
const ORB_MS = 8000;
const ORB_R = 42;
const ORB_TICK = 500;
const ORB_FAST_TICK = 170;
const ORB_FAST_MS = 3000;
const ORB_DMG = 2;
const ORB_BRUSH = 4;
const ORB_MAX = 3;

// ── Focuses ───────────────────────────────────────────────────────────────────
/** Livewire: the lightning is the weapon. */
const LIVE_PULL = 1.35;
const LIVE_BOOST = 2;
const LIVE_ZAP = 1.5;
const LIVE_DASH = 0.7;
/** Faultline: the current is home ground. */
const FAULT_MS = 1.5;
const FAULT_TRI = 0.7;
/** Entropy: more blades that turn faster. Your own plasma hurts you in full. */
const ENTROPY_BLADES = 2;
const ENTROPY_PIVOT = 1100;

const SYNC_MS = 110;

export interface PlasmaArenaApi extends KitArenaApi {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
}

interface Charge { goAt: number; start: number; locked: boolean; ang: number; rebound: boolean }
interface Tri {
  id: number; owner: Owner; x: number; y: number; vx: number; vy: number; face: number;
  boost: 0 | 1 | 2; boostUntil: number; nextZap: number;
  /** Currents it is touching, so one crossing counts once. */
  on: Set<number>;
  saw: 0 | 1 | 2; sawUntil: number; nextSaw: number;
  charge: Charge | null;
  dash: { until: number; hit: Set<Fighter>; again: boolean } | null;
  hits: Map<Fighter, number>;
  openAt: number;
}
interface Current {
  id: number; owner: Owner; ax: number; ay: number; bx: number; by: number; vx: number; vy: number;
  born: number; until: number; tick: number; over: boolean;
  /** Bot: whether it will manage to stop this one on the target. */
  stops?: boolean;
}
interface Blade {
  id: number; owner: Owner; x: number; y: number; ang: number; from: number;
  pivotUntil: number; pivots: number; hits: Map<Fighter, number>;
}
interface Seeker { owner: Owner; x: number; y: number; vx: number; vy: number; target: Fighter | null; hostile: boolean; strong: boolean; until: number; trail: Pt[] }
interface Shot { owner: Owner; x: number; y: number; vx: number; vy: number; until: number; safeUntil: number }
interface Orb { owner: Owner; host: Fighter; x: number; y: number; ang: number; until: number; nextTick: number; fastUntil: number; brush: Map<Fighter, number> }
interface Storm { from: number; until: number; next: number; gap: number; final: boolean }
interface Side {
  unstableUntil: number; unstableReady: number; seed: number;
  bank: number; stacks: number;
  storm: Storm | null; orbReady: number; triAt: number;
  /** Bot: where it is pulling the phasers, until then. */
  pull: { x: number; y: number; until: number } | null;
}
const makeSide = (): Side => ({ unstableUntil: 0, unstableReady: 0, seed: 1, bank: 0, stacks: 0, storm: null, orbReady: 0, triAt: 0, pull: null });

const segDist = (px: number, py: number, ax: number, ay: number, bx: number, by: number): number => {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const u = l ? Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0;
  return Math.hypot(px - ax - dx * u, py - ay - dy * u);
};
const crosses = (a: Current, b: Current): boolean => {
  const o = (px: number, py: number, qx: number, qy: number, rx: number, ry: number): number => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  return o(a.ax, a.ay, a.bx, a.by, b.ax, b.ay) * o(a.ax, a.ay, a.bx, a.by, b.bx, b.by) < 0
    && o(b.ax, b.ay, b.bx, b.by, a.ax, a.ay) * o(b.ax, b.ay, b.bx, b.by, a.bx, a.by) < 0;
};

/**
 * Plasma — nothing it makes cares whose side it is on. Rebuilt 2026-12-29 from the user's list.
 *
 * The weapon is a **Plasma Phaser** (`Tri`), a triangle that is always on the field and is never aimed,
 * only pulled: each pulse at the cursor drags it that way. Everything else changes the phaser.
 *
 * - **Innate Instability** (Space, or every 25 damage it does to itself): 2s untouchable, looking like no
 *   element in particular. Set off by self damage it also leaves 3% resistance behind, up to 40%.
 * - **Plasma Current** (E): two pylons and the lightning between them. A phaser that crosses it is
 *   *boosted*: pulses pull it harder and it strikes whoever is near. E+: crossed currents are stronger.
 * - **Unstable Charge** (R): 2s, then the phaser dashes at you. The line is locked just early enough for a
 *   sidestep (`lockLead`). R+: and again 2s later.
 * - **Chaos Blades** (F): fly to a wall, turn on the spot for 2s, fly again; they break on the wall after
 *   the third turn. Whoever they cut is in Chaos: a new blade leaves the top of their head 2s later.
 *   F+: a blade that meets a phaser gives it a saw, and a current makes that saw bigger.
 * - **Pure CHAOS!** (Q): the phaser spits homing orbs: at an enemy near the phaser, or else at you.
 *   Q+: white energy, eight volleys, and each one launches the phaser.
 * - **Mastery**: the closing walls, and Plasmorb.
 *
 * Every hit goes through `hurt`, which sends the owner's own body to `selfHit`.
 *
 * Online, the owner's machine decides everything. It sends the whole field as one line (`plz-w:`, every
 * 110ms) that the other side only draws, plus `plz-z` lightning, `plz-l` lasers and `plz-b` blasts.
 */
export class PlasmaKit implements KitModule {
  readonly id = PLASMA_ELEMENT_ID;
  private avatars: Record<Owner, BaseAvatar | null> = { player: null, npc: null };
  private auras: Partial<Record<`${Owner}:${PlasmaAuraStyle}`, PlasmaAura>> = {};
  private fxs: Partial<Record<Owner, PlasmaFx>> = {};
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private wallGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private tris: Tri[] = [];
  private currents: Current[] = [];
  private blades: Blade[] = [];
  private seekers: Seeker[] = [];
  private shots: Shot[] = [];
  private orbs: Orb[] = [];
  /** Who is in Chaos, whose it is, and when their blade comes out. */
  private chaos = new Map<Fighter, { by: Owner; at: number }>();
  private marked = new Set<Fighter>();
  /** The player's held E. */
  private winding: { since: number } | null = null;
  private wallStart = -1;
  private wallHits = new Map<Fighter, number>();
  private watched = new WeakSet<Fighter>();
  private nextId = 1;
  private sentAt = 0;

  constructor(private api: PlasmaArenaApi) {}

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private root(f: Fighter): Fighter { return f instanceof BodySection ? f.owner : f; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }
  private col(owner: Owner): PlasmaColorFn { return (base) => this.api.color(owner, base); }
  private fx(owner: Owner): PlasmaFx { return this.fxs[owner] ??= new PlasmaFx(this.api.scene, this.col(owner)); }
  private up(owner: Owner, slot: string): boolean { return this.api.hasUpgrade(owner, slot); }
  private focus(owner: Owner, name: 'livewire' | 'faultline' | 'entropy'): boolean { return this.api.hasFocus(owner, `plasma-${name}`); }

  isPlasma(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return (owner === 'player' ? this.api.elementId : this.api.npcElementId) === PLASMA_ELEMENT_ID;
  }
  private mastered(owner: Owner): boolean {
    return this.isPlasma(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn());
  }
  private hasOrb(owner: Owner): boolean {
    return this.mastered(owner) && (owner === 'player' ? this.api.masteryBind('shift') : this.api.npcMasteryBind('shift')) === PLASMORB_ID;
  }
  /** This sim decides `owner`'s hits: always our own; the npc's only when it is a local bot. */
  private simulates(owner: Owner): boolean { return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion); }
  private unstable(owner: Owner): boolean { return this.now < this.side(owner).unstableUntil; }
  trisOf(owner: Owner): Tri[] { return this.tris.filter((t) => t.owner === owner); }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }
  /** Everyone `owner`'s plasma can touch: the other side, and `owner`. */
  private everyone(owner: Owner): Fighter[] {
    const me = this.fighter(owner);
    return this.alive(me) ? [...this.targetsOf(owner), me] : this.targetsOf(owner);
  }
  private nearestOf(list: Fighter[], x: number, y: number, max: number): Fighter | null {
    let best: Fighter | null = null;
    for (const f of list) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < max) { max = d; best = f; }
    }
    return best;
  }
  private clamp(x: number, y: number, pad: number): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }
  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.5): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }
  private shake(ms: number, k: number): void { this.api.scene.cameras.main.shake(ms, k); }
  private record(owner: Owner, key: string): void { if (owner === 'player' && this.isPlasma('player')) this.api.addMasteryStat(key, 1); }
  private play(owner: Owner, g: Parameters<BaseAvatar['play']>[0], ang?: number, ms?: number): void { this.avatars[owner]?.play(g, ang, ms); }

  // ── Damage ─────────────────────────────────────────────────────────────────

  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, dot = false): void {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return;
    if (this.root(t) === this.fighter(owner)) { this.selfHit(owner, base); return; }
    t.lastDamageOwner = owner;
    t.takeDamage(Math.max(1, Math.round(base)), { source: this.fighter(owner), sourceX: x, sourceY: y, dot });
  }

  /** Its own plasma. `full`: the number is already what it should be. */
  private selfHit(owner: Owner, base: number, full = false): void {
    const f = this.fighter(owner);
    if (!this.owns(f) || !this.alive(f) || this.unstable(owner)) return;
    const n = Math.max(1, Math.round(base * (full || this.focus(owner, 'entropy') ? 1 : SELF_SHARE)));
    const before = f.hp;
    // Its own plasma burns it in co-op too, where an ally's would be refused.
    Fighter.asNonAllyDamage(() => f.takeDamage(n, { selfInflicted: true }));
    const s = this.side(owner);
    s.bank += Math.max(0, before - f.hp);
    if (s.bank < SELF_BANK || !this.alive(f)) return;
    s.bank -= SELF_BANK;
    s.stacks++;
    this.goUnstable(owner);
  }

  private resist(owner: Owner): number { return Math.min(RESIST_MAX, this.side(owner).stacks * RESIST_STEP); }

  // ── Passive ────────────────────────────────────────────────────────────────

  private goUnstable(owner: Owner): void {
    const s = this.side(owner), f = this.fighter(owner);
    s.unstableUntil = this.now + UNSTABLE_MS;
    s.seed = 1 + Math.random() * 98;
    f.plasmaUnstable = true;
    this.unstableFx(owner);
    this.sentAt = 0;
  }
  private unstableFx(owner: Owner): void {
    const f = this.fighter(owner), fx = this.fx(owner);
    fx.flash(f.x, f.y, 34, 9, PLASMA.blush);
    fx.discharge(f.x, f.y, 62, 9, PLASMA.pink, 320, 9);
    this.sfx(owner, 'chaos', f.x, 1.5, 0.6);
  }
  /** Space. It does not move you. */
  private pressSpace(owner: Owner): boolean {
    const s = this.side(owner);
    if (this.now < s.unstableReady || this.unstable(owner)) return false;
    s.unstableReady = this.now + UNSTABLE_CD;
    this.goUnstable(owner);
    return true;
  }
  /** `Fighter` holds the two halves the rest of the game reads. */
  private writeBody(): void {
    for (const o of BOTH) {
      const f = this.fighter(o);
      if (!f) continue;
      const on = this.isPlasma(o);
      if (!on && !this.marked.has(f)) continue;
      f.plasmaUnstable = on && this.unstable(o);
      // The other player's resistance reaches us through their own `dm`.
      f.plasmaIncomingMult = on && this.owns(f) ? 1 - this.resist(o) : 1;
      if (on) this.marked.add(f); else this.marked.delete(f);
    }
  }

  // ── Click: pulling the phasers ─────────────────────────────────────────────

  /** One or two always on the field; one that was taken off it grows back. */
  private keepTris(owner: Owner): void {
    const want = this.up(owner, 'click') ? 2 : 1;
    const mine = this.trisOf(owner);
    const s = this.side(owner);
    if (mine.length >= want) { s.triAt = this.now + TRI_RESPAWN; return; }
    if (this.now < s.triAt) return;
    const f = this.fighter(owner);
    for (let i = mine.length; i < want; i++) {
      const p = this.clamp(f.x + (i ? 70 : -70) * (owner === 'player' ? 1 : -1), f.y - 54, TRI_R);
      this.tris.push({
        id: this.nextId++, owner, x: p.x, y: p.y, vx: 0, vy: 0, face: -Math.PI / 2, boost: 0, boostUntil: 0, nextZap: 0, on: new Set(),
        saw: 0, sawUntil: 0, nextSaw: 0, charge: null, dash: null, hits: new Map([[f, this.now + 900]]), openAt: -9999,
      });
      this.fx(owner).ring(p.x, p.y, 6, 40, PLASMA.magenta, 340, 8, 3);
    }
  }

  doPulse(owner: Owner, x: number, y: number): void {
    const fx = this.fx(owner);
    fx.ring(x, y, 34, 6, PLASMA.orchid, 230, 8, 2.4);
    fx.discharge(x, y, 20, 3, PLASMA.magenta, 170, 8);
    const f = this.fighter(owner);
    this.play(owner, 'punch', Math.atan2(y - f.y, x - f.x));
    if (!this.simulates(owner)) return;
    for (const t of this.trisOf(owner)) {
      if (t.dash || t.charge?.locked) continue;
      const dx = x - t.x, dy = y - t.y, d = Math.hypot(dx, dy);
      if (d < 5) continue;
      const pull = PULSE_PULL * BOOST_PULL[this.boostOf(t)] * (this.focus(owner, 'livewire') ? LIVE_PULL : 1) * Math.min(1, d / 80);
      // Old momentum bleeds a little each pulse, or it would only ever circle the cursor.
      t.vx = t.vx * 0.88 + (dx / d) * pull;
      t.vy = t.vy * 0.88 + (dy / d) * pull;
      const v = Math.hypot(t.vx, t.vy), max = TRI_VMAX * (this.boostOf(t) ? 1.25 : 1);
      if (v > max) { t.vx *= max / v; t.vy *= max / v; }
    }
  }

  private boostOf(t: Tri): 0 | 1 | 2 { return this.now < t.boostUntil ? t.boost : 0; }
  private sawOf(t: Tri): 0 | 1 | 2 { return this.now < t.sawUntil ? t.saw : 0; }
  private isFinal(owner: Owner): boolean { const s = this.side(owner).storm; return !!s && s.final && this.now >= s.from; }

  private tickTri(t: Tri, dt: number): void {
    const now = this.now, owner = t.owner, me = this.fighter(owner);
    const list = this.everyone(owner);
    const px = t.x, py = t.y;
    const white = this.isFinal(owner);

    if (t.charge) this.tickCharge(t, t.charge, me);
    if (!t.dash && !t.charge?.locked) {
      if (this.up(owner, 'click')) {
        const n = this.nearestOf(list, t.x, t.y, FINICKY_RANGE);
        if (n) {
          const a = Math.atan2(n.y - t.y, n.x - t.x);
          t.vx += Math.cos(a) * FINICKY_ACCEL * dt; t.vy += Math.sin(a) * FINICKY_ACCEL * dt;
        }
      }
      const k = Math.exp(-(white ? FINAL_DRAG : TRI_DRAG) * dt);
      t.vx *= k; t.vy *= k;
    }
    t.x += t.vx * dt; t.y += t.vy * dt;

    const b = this.api.bounds, keep = white ? 0.96 : TRI_BOUNCE;
    let wall = false;
    if (t.x < b.left + TRI_R) { t.x = b.left + TRI_R; t.vx = Math.abs(t.vx) * keep; wall = true; }
    if (t.x > b.right - TRI_R) { t.x = b.right - TRI_R; t.vx = -Math.abs(t.vx) * keep; wall = true; }
    if (t.y < b.top + TRI_R) { t.y = b.top + TRI_R; t.vy = Math.abs(t.vy) * keep; wall = true; }
    if (t.y > b.bottom - TRI_R) { t.y = b.bottom - TRI_R; t.vy = -Math.abs(t.vy) * keep; wall = true; }
    if (t.dash && (wall || now >= t.dash.until)) this.endDash(t, t.dash);

    const v = Math.hypot(t.vx, t.vy);
    if (v > 40 && !t.charge?.locked) t.face = Phaser.Math.Angle.RotateTo(t.face, Math.atan2(t.vy, t.vx), dt * 14);

    this.triMeetsCurrents(t, px, py);
    for (const f of list) {
      const key = this.root(f);
      if (segDist(f.x, f.y, px, py, t.x, t.y) > TRI_R + this.bodyR(f)) continue;
      if (t.dash) {
        if (t.dash.hit.has(key)) continue;
        t.dash.hit.add(key);
        t.hits.set(key, now + TRI_HIT_CD);
        this.hurt(owner, f, DASH_DMG * (this.focus(owner, 'livewire') ? LIVE_DASH : 1) * (white ? FINAL_HIT : 1), t.x, t.y);
        this.blast(owner, f.x, f.y, 52);
        this.shake(140, 0.005);
        if (key !== me) this.record(owner, 'arenaCrumbles');
      } else if (now >= (t.hits.get(key) ?? 0)) {
        t.hits.set(key, now + TRI_HIT_CD);
        const dmg = Phaser.Math.Linear(TRI_DMG_LO, TRI_DMG_HI, Math.min(1, v / 420));
        this.hurt(owner, f, dmg * (this.focus(owner, 'faultline') ? FAULT_TRI : 1) * (white ? FINAL_HIT : 1), t.x, t.y);
        this.fx(owner).discharge(f.x, f.y, 34, 5, PLASMA.magenta, 230, 9);
        this.sfx(owner, 'plasma-arc', f.x, 1.2, 0.5);
      }
    }
    this.tickZap(t, list);
    this.tickSaw(t, list);
  }

  // ── Boosts: crossing a current ─────────────────────────────────────────────

  private triMeetsCurrents(t: Tri, px: number, py: number): void {
    const path = { ax: px, ay: py, bx: t.x, by: t.y } as Current;
    for (const c of this.currents) {
      if (c.owner !== t.owner) continue;
      const near = segDist(t.x, t.y, c.ax, c.ay, c.bx, c.by) < CURRENT_HALF + 6 || crosses(path, c);
      if (!near) { t.on.delete(c.id); continue; }
      const level = c.over ? 2 : 1;
      const had = this.boostOf(t);
      t.boost = Math.max(had, level) as 1 | 2;
      t.boostUntil = this.now + BOOST_MS * (this.focus(t.owner, 'livewire') ? LIVE_BOOST : 1);
      if (t.on.has(c.id)) continue;
      t.on.add(c.id);
      if (this.sawOf(t)) { t.saw = 2; t.sawUntil = Math.max(t.sawUntil, this.now + SAW_BIG_MS); }
      this.fx(t.owner).discharge(t.x, t.y, 54, 7, level > 1 ? PLASMA.hot : PLASMA.blush, 300, 9);
      this.sfx(t.owner, 'electric-charge', t.x, 1.5, 0.5);
    }
  }

  private tickZap(t: Tri, list: Fighter[]): void {
    const level = this.boostOf(t);
    if (!level || this.now < t.nextZap) return;
    const f = this.nearestOf(list, t.x, t.y, ZAP_RANGE);
    if (!f) return;
    t.nextZap = this.now + ZAP_GAP[level];
    this.zapFx(t.owner, t.x, t.y, f.x, f.y);
    this.send(`plz-z:${Math.round(t.x)}:${Math.round(t.y)}:${Math.round(f.x)}:${Math.round(f.y)}`);
    if (this.root(f) !== this.fighter(t.owner)) this.record(t.owner, 'voltRelays');
    this.hurt(t.owner, f, ZAP_DMG[level] * (this.focus(t.owner, 'livewire') ? LIVE_ZAP : 1), t.x, t.y);
  }
  private zapFx(owner: Owner, x: number, y: number, tx: number, ty: number): void {
    const fx = this.fx(owner);
    fx.bolt(x, y, tx, ty, PLASMA.blush, 9, 260, 3.4);
    fx.discharge(tx, ty, 24, 4, PLASMA.magenta, 220, 9);
    this.sfx(owner, 'plasma-arc', tx, 1.4, 0.45);
  }

  // ── E: Plasma Current ──────────────────────────────────────────────────────

  doCurrent(owner: Owner, x: number, y: number, spread = 165): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(y - f.y, x - f.x);
    this.play(owner, 'clap', ang);
    if (!this.simulates(owner)) return;
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    const a = this.clamp(f.x + nx * spread, f.y + ny * spread, 14), b = this.clamp(f.x - nx * spread, f.y - ny * spread, 14);
    const mine = this.currents.filter((c) => c.owner === owner);
    if (mine.length >= CURRENT_MAX) this.currents.splice(this.currents.indexOf(mine[0]), 1);
    this.currents.push({
      id: this.nextId++, owner, ax: a.x, ay: a.y, bx: b.x, by: b.y, vx: Math.cos(ang) * CURRENT_SPEED, vy: Math.sin(ang) * CURRENT_SPEED,
      born: this.now, until: this.now + CURRENT_MS * (this.focus(owner, 'faultline') ? FAULT_MS : 1), tick: 0, over: false,
    });
    const fx = this.fx(owner);
    fx.flash(a.x, a.y, 18, 9, PLASMA.orchid); fx.flash(b.x, b.y, 18, 9, PLASMA.orchid);
    fx.bolt(a.x, a.y, b.x, b.y, PLASMA.white, 9, 280, 4);
  }
  /** E again: whatever is still travelling stops there. */
  private halt(owner: Owner): boolean {
    let any = false;
    for (const c of this.currents) if (c.owner === owner && (c.vx || c.vy)) { c.vx = c.vy = 0; any = true; }
    return any;
  }

  private tickCurrents(dt: number): void {
    const b = this.api.bounds;
    for (const c of this.currents) c.over = this.up(c.owner, 'e') && this.currents.some((o) => o !== c && o.owner === c.owner && crosses(o, c));
    for (const c of [...this.currents]) {
      if (!this.simulates(c.owner)) { c.ax += c.vx * dt; c.bx += c.vx * dt; c.ay += c.vy * dt; c.by += c.vy * dt; continue; }
      if (this.now >= c.until) { this.dropCurrent(c); continue; }
      if (c.vx || c.vy) {
        const q = [c.ax + c.vx * dt, c.bx + c.vx * dt, c.ay + c.vy * dt, c.by + c.vy * dt];
        // It stops at the wall rather than leaving through it.
        if (Math.min(q[0], q[1]) < b.left + 13 || Math.max(q[0], q[1]) > b.right - 13 || Math.min(q[2], q[3]) < b.top + 13 || Math.max(q[2], q[3]) > b.bottom - 13) c.vx = c.vy = 0;
        else [c.ax, c.bx, c.ay, c.by] = q;
      }
      const bead = this.targetsOf(c.owner).find((f) => Math.min(Math.hypot(f.x - c.ax, f.y - c.ay), Math.hypot(f.x - c.bx, f.y - c.by)) <= 20);
      if (bead) { this.hurt(c.owner, bead, COLLAPSE_DMG, bead.x, bead.y); this.collapse(c); continue; }
      c.tick += dt * 1000;
      while (c.tick >= CURRENT_TICK) {
        c.tick -= CURRENT_TICK;
        for (const f of this.everyone(c.owner)) {
          const mine = this.root(f) === this.fighter(c.owner);
          if (mine && (this.now - c.born < CURRENT_GRACE || this.focus(c.owner, 'faultline'))) continue;
          if (segDist(f.x, f.y, c.ax, c.ay, c.bx, c.by) > CURRENT_HALF + (c.over ? 8 : 0)) continue;
          this.hurt(c.owner, f, c.over ? CURRENT_OVER_DMG : CURRENT_DMG, f.x, f.y, true);
          if (Math.random() < 0.3) this.fx(c.owner).motes(f.x, f.y, 1, { speed: 110, size: 3, life: 260, color: PLASMA.orchid });
        }
      }
    }
  }
  private dropCurrent(c: Current): void {
    const i = this.currents.indexOf(c);
    if (i < 0) return;
    this.currents.splice(i, 1);
    this.fx(c.owner).motes((c.ax + c.bx) / 2, (c.ay + c.by) / 2, 6, { speed: 140, size: 4, color: PLASMA.orchid });
  }
  /** An enemy ran into a pylon: the whole thing goes off at its middle. */
  private collapse(c: Current): void {
    this.dropCurrent(c);
    const x = (c.ax + c.bx) / 2, y = (c.ay + c.by) / 2, r = splashOf(this.fighter(c.owner), COLLAPSE_R);
    this.blast(c.owner, x, y, r);
    for (const f of this.everyone(c.owner)) if (Math.hypot(f.x - x, f.y - y) <= r) this.hurt(c.owner, f, COLLAPSE_DMG, x, y);
    if (this.simulates(c.owner)) this.api.notifyAoe(x, y, r, c.owner, COLLAPSE_DMG);
  }
  private blast(owner: Owner, x: number, y: number, r: number): void {
    this.fx(owner).boom(x, y, r, { color: PLASMA.orchid, bolts: 8, motes: 7 });
    this.sfx(owner, 'explosion-small', x, 1.2, 0.5);
    if (this.simulates(owner)) this.send(`plz-b:${Math.round(x)}:${Math.round(y)}:${Math.round(r)}`);
  }

  // ── R: Unstable Charge ─────────────────────────────────────────────────────

  doCharge(owner: Owner): void {
    this.play(owner, 'flex');
    this.sfx(owner, 'electric-charge', this.fighter(owner).x, 0.8, 0.6);
    if (!this.simulates(owner)) return;
    for (const t of this.trisOf(owner)) this.charge(t, true);
  }
  private charge(t: Tri, first: boolean): void {
    t.charge = { start: this.now, goAt: this.now + CHARGE_MS, locked: false, ang: t.face, rebound: first && this.up(t.owner, 'r') };
    t.dash = null;
  }
  /**
   * How long before it goes the phaser fixes its line: the time to walk clear of it at the speed the
   * caster is moving now, less the time the dash itself takes. Holding left or right is enough; standing isn't.
   */
  private lockLead(me: Fighter, d: number): number {
    const v = Math.max(80, me.speed * this.api.speedMultOf(me));
    const clear = (TRI_R + this.bodyR(me) + 12) / v;
    return Phaser.Math.Clamp(clear - Math.max(0, d - TRI_R - this.bodyR(me)) / DASH_SPEED, 0.08, 0.7) * 1000;
  }
  private tickCharge(t: Tri, c: Charge, me: Fighter): void {
    if (!this.alive(me)) { t.charge = null; return; }
    const d = Math.hypot(me.x - t.x, me.y - t.y);
    if (!c.locked) {
      c.ang = Math.atan2(me.y - t.y, me.x - t.x);
      if (c.goAt - this.now > this.lockLead(me, d)) return;
      c.locked = true;
      t.vx = t.vy = 0;
      t.face = c.ang;
      this.sfx(t.owner, 'electric-charge', t.x, 2, 0.6);
    }
    if (this.now < c.goAt) return;
    t.charge = null;
    t.dash = { until: this.now + ((d + DASH_PAST) / DASH_SPEED) * 1000, hit: new Set(), again: c.rebound };
    t.vx = Math.cos(c.ang) * DASH_SPEED; t.vy = Math.sin(c.ang) * DASH_SPEED;
    this.fx(t.owner).discharge(t.x, t.y, 60, 8, PLASMA.hot, 280, 9);
    this.sfx(t.owner, 'dash', t.x, 0.8, 0.8);
    this.sentAt = 0;
  }
  private endDash(t: Tri, d: NonNullable<Tri['dash']>): void {
    t.dash = null;
    if (!this.isFinal(t.owner)) { t.vx *= 0.3; t.vy *= 0.3; }
    if (d.again) { this.charge(t, false); this.sfx(t.owner, 'electric-charge', t.x, 1, 0.5); }
  }

  // ── F: Chaos Blades ────────────────────────────────────────────────────────

  doBlades(owner: Owner): void {
    const f = this.fighter(owner), fx = this.fx(owner);
    this.play(owner, 'sweep');
    const n = BLADE_N + (this.focus(owner, 'entropy') ? ENTROPY_BLADES : 0);
    fx.flash(f.x, f.y, 26, 9, PLASMA.pink);
    fx.discharge(f.x, f.y, 70, n, PLASMA.pink, 360, 8);
    fx.ring(f.x, f.y, 12, 60, PLASMA.blush, 340, 7, 3);
    for (let i = 0; i < n; i++) this.spawnBlade(owner, f.x, f.y, (i * TAU) / n, f, 900);
  }
  private spawnBlade(owner: Owner, x: number, y: number, ang: number, safe: Fighter, ms: number): void {
    if (!this.simulates(owner)) return;
    if (this.blades.filter((b) => b.owner === owner).length >= BLADE_CAP) return;
    this.blades.push({ id: this.nextId++, owner, x, y, ang, from: ang, pivotUntil: 0, pivots: 0, hits: new Map([[this.root(safe), this.now + ms]]) });
  }
  private pivotMs(owner: Owner): number { return this.focus(owner, 'entropy') ? ENTROPY_PIVOT : BLADE_PIVOT_MS; }

  private tickBlades(dt: number): void {
    const b = this.api.bounds, now = this.now;
    for (const k of [...this.blades]) {
      const sim = this.simulates(k.owner);
      if (now < k.pivotUntil) continue;
      const px = k.x, py = k.y;
      k.x += Math.cos(k.ang) * BLADE_SPEED * dt; k.y += Math.sin(k.ang) * BLADE_SPEED * dt;
      if (!sim) continue;
      for (const f of this.everyone(k.owner)) {
        const key = this.root(f);
        if (now < (k.hits.get(key) ?? 0) || segDist(f.x, f.y, px, py, k.x, k.y) > this.bodyR(f) + 9) continue;
        k.hits.set(key, now + BLADE_HIT_CD);
        this.hurt(k.owner, f, BLADE_DMG, k.x, k.y);
        this.fx(k.owner).discharge(f.x, f.y, 34, 5, PLASMA.pink, 260, 9);
        this.sfx(k.owner, 'slash', f.x, 1.4, 0.4);
        if (key !== this.fighter(k.owner) && !this.alive(f)) this.record(k.owner, 'chaosBladeKills');
        this.inflictChaos(k.owner, key);
      }
      if (this.up(k.owner, 'f')) {
        for (const t of this.trisOf(k.owner)) {
          if (segDist(t.x, t.y, px, py, k.x, k.y) > TRI_R + 14) continue;
          if (!this.sawOf(t)) { t.saw = 1; this.fx(t.owner).ring(t.x, t.y, 10, SAW_R[1], PLASMA.pink, 260, 9, 4); this.sfx(t.owner, 'slash', t.x, 0.7, 0.6); }
          t.sawUntil = Math.max(t.sawUntil, now + SAW_MS);
        }
      }
      const nx = k.x < b.left + 12 ? 1 : k.x > b.right - 12 ? -1 : 0, ny = k.y < b.top + 12 ? 1 : k.y > b.bottom - 12 ? -1 : 0;
      if (!nx && !ny) continue;
      const c = this.clamp(k.x, k.y, 12);
      k.x = c.x; k.y = c.y;
      if (k.pivots >= BLADE_PIVOTS) { this.shatter(k); continue; }
      k.pivots++;
      k.from = k.ang;
      k.ang = Math.atan2(ny, nx) + (Math.random() - 0.5) * 2.3;
      k.pivotUntil = now + this.pivotMs(k.owner);
      this.fx(k.owner).motes(k.x, k.y, 3, { speed: 130, size: 3.4, angle: Math.atan2(ny, nx), spread: 1, color: PLASMA.pink });
    }
  }
  private shatter(k: Blade): void {
    this.blades.splice(this.blades.indexOf(k), 1);
    this.fx(k.owner).motes(k.x, k.y, 8, { speed: 210, size: 4, color: PLASMA.pink });
    this.fx(k.owner).discharge(k.x, k.y, 26, 5, PLASMA.blush, 240, 9);
    this.sfx(k.owner, 'shield-break', k.x, 1.7, 0.25);
  }

  private inflictChaos(by: Owner, f: Fighter): void {
    if (this.chaos.has(f) || !this.alive(f)) return;
    if (f === this.fighter(by) && this.unstable(by)) return;
    this.chaos.set(f, { by, at: this.now + CHAOS_MS });
  }
  private tickChaos(): void {
    for (const [f, c] of this.chaos) {
      if (!this.alive(f)) { this.chaos.delete(f); continue; }
      if (this.now < c.at) continue;
      this.chaos.delete(f);
      if (!this.simulates(c.by)) continue;
      // Straight up off the top of the head, so it does not start inside them.
      this.spawnBlade(c.by, f.x, f.y - this.bodyR(f) - 12, -Math.PI / 2, f, 600);
      this.fx(c.by).ring(f.x, f.y - this.bodyR(f), 6, 34, PLASMA.pink, 260, 9, 3);
      this.sfx(c.by, 'chaos', f.x, 1.6, 0.4);
    }
  }

  private tickSaw(t: Tri, list: Fighter[]): void {
    const size = this.sawOf(t);
    if (!size || this.now < t.nextSaw) return;
    t.nextSaw = this.now + SAW_TICK;
    const r = splashOf(this.fighter(t.owner), SAW_R[size]);
    for (const f of list) {
      if (Math.hypot(f.x - t.x, f.y - t.y) > r + this.bodyR(f) * 0.6) continue;
      this.hurt(t.owner, f, SAW_DMG, t.x, t.y, true);
      this.fx(t.owner).motes(f.x, f.y, 2, { speed: 230, size: 3, life: 240, color: PLASMA.pink });
      this.inflictChaos(t.owner, this.root(f));
    }
  }

  // ── Q: Pure CHAOS! ─────────────────────────────────────────────────────────

  doPureChaos(owner: Owner): void {
    const f = this.fighter(owner), fx = this.fx(owner), final = this.up(owner, 'q');
    this.play(owner, 'raise', -Math.PI / 2, final ? FINAL_CHARGE : 900);
    if (final) fx.charge(f.x, f.y, 120, FINAL_CHARGE, PLASMA.white, 9);
    else this.openStorm(owner);
    if (!this.simulates(owner)) return;
    const from = this.now + (final ? FINAL_CHARGE : 0);
    // The first volley is on the cast and the last as it ends.
    this.side(owner).storm = { from, until: from + STORM_MS, next: from, gap: STORM_MS / ((final ? VOLLEYS_UP : VOLLEYS) - 1), final };
  }
  private openStorm(owner: Owner): void {
    const f = this.fighter(owner), fx = this.fx(owner);
    fx.flash(f.x, f.y, 44, 10, PLASMA.blush);
    fx.discharge(f.x, f.y, 110, 12, PLASMA.magenta, 460, 9);
    fx.ring(f.x, f.y, 18, 100, PLASMA.white, 450, 9, 4);
    this.shake(260, 0.006);
  }
  private tickStorm(owner: Owner): void {
    const s = this.side(owner), q = s.storm;
    if (!q || !this.simulates(owner)) return;
    if (!this.alive(this.fighter(owner))) { s.storm = null; return; }
    if (this.now >= q.next && q.next <= q.until + 1) {
      if (q.final && q.next === q.from) this.openStorm(owner);
      q.next += q.gap;
      this.volley(owner, q.final);
    }
    if (this.now >= q.until && q.next > q.until + 1) {
      s.storm = null;
      const f = this.fighter(owner);
      this.fx(owner).discharge(f.x, f.y, 96, 10, PLASMA.magenta, 420, 9);
    }
  }
  private volley(owner: Owner, final: boolean): void {
    const mine = this.trisOf(owner), me = this.fighter(owner);
    const n = mine.length > 1 ? 3 : 5;
    for (const t of mine) {
      const foe = this.nearestOf(this.targetsOf(owner), t.x, t.y, VOLLEY_RANGE);
      const strong = this.boostOf(t) > 0;
      for (let i = 0; i < n; i++) {
        const a = t.face + (i / n) * TAU + Math.random() * 0.4;
        this.seekers.push({ owner, x: t.x + Math.cos(a) * 18, y: t.y + Math.sin(a) * 18, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, target: foe ?? me, hostile: !foe, strong, until: this.now + 6000, trail: [] });
      }
      t.openAt = this.now;
      this.fx(owner).discharge(t.x, t.y, 58, n, foe ? PLASMA.magenta : PLASMA.red, 320, 9);
      if (!final || t.charge?.locked || t.dash) continue;
      t.vx = Math.cos(t.face) * FINAL_SPEED; t.vy = Math.sin(t.face) * FINAL_SPEED;
      this.fx(owner).ring(t.x, t.y, 12, 70, PLASMA.white, 320, 9, 4);
    }
    this.sfx(owner, 'chaos', me.x, 1.3, 0.5);
  }
  private tickSeekers(dt: number): void {
    this.seekers = this.seekers.filter((s) => {
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 7) s.trail.shift();
      if (!this.simulates(s.owner)) { s.x += s.vx * dt; s.y += s.vy * dt; return true; }
      const f = s.target;
      if (this.now >= s.until || !this.alive(f)) return false;
      const a = Math.atan2(f.y - s.y, f.x - s.x);
      // Turned toward them, not pushed: a push this close to the target only ever puts it in orbit.
      const k = Math.min(1, 3.4 * dt);
      s.vx += (Math.cos(a) * 300 - s.vx) * k; s.vy += (Math.sin(a) * 300 - s.vy) * k;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (Math.hypot(f.x - s.x, f.y - s.y) > 22) return true;
      const hit = s.strong ? SEEK_STRONG : 1;
      if (s.hostile) this.selfHit(s.owner, SEEK_SELF * hit, true);
      else this.hurt(s.owner, f, SEEK_DMG * hit, s.x, s.y);
      this.fx(s.owner).discharge(s.x, s.y, s.strong ? 46 : 30, 5, s.hostile ? PLASMA.blood : PLASMA.magenta, 240, 9);
      return false;
    });
  }

  // ── Mastery: Plasmorb ──────────────────────────────────────────────────────

  private orbReady(owner: Owner): boolean { return this.now >= this.side(owner).orbReady && this.trisOf(owner).length > 0; }

  doPlasmorb(owner: Owner, x: number, y: number): void {
    const f = this.fighter(owner);
    this.play(owner, 'flex');
    this.sfx(owner, 'plasma-arc', f.x, 0.8, 0.8);
    this.side(owner).orbReady = this.now + ORB_CD;
    if (!this.simulates(owner)) return;
    this.send(PLASMORB_ID);
    for (const t of this.trisOf(owner)) {
      t.openAt = this.now;
      const a = Math.hypot(x - t.x, y - t.y) > 4 ? Math.atan2(y - t.y, x - t.x) : t.face;
      if (this.boostOf(t)) this.laser(t, a);
      else this.shots.push({ owner, x: t.x, y: t.y, vx: Math.cos(a) * ORB_SPEED, vy: Math.sin(a) * ORB_SPEED, until: this.now + ORB_FLY, safeUntil: this.now + 150 });
    }
  }
  /** A boosted phaser's orb gets there at once: down a line, onto the first body on it. You count. */
  private laser(t: Tri, a: number): void {
    const b = this.api.bounds, c = Math.cos(a), s = Math.sin(a);
    let len = Math.min(c > 0 ? (b.right - t.x) / c : c < 0 ? (b.left - t.x) / c : Infinity, s > 0 ? (b.bottom - t.y) / s : s < 0 ? (b.top - t.y) / s : Infinity);
    let hit: Fighter | null = null;
    for (const f of this.everyone(t.owner)) {
      const along = (f.x - t.x) * c + (f.y - t.y) * s;
      if (along < 0 || along > len || Math.abs((f.y - t.y) * c - (f.x - t.x) * s) > this.bodyR(f) + 9) continue;
      len = along; hit = f;
    }
    const ex = t.x + c * len, ey = t.y + s * len;
    this.laserFx(t.owner, t.x, t.y, ex, ey);
    this.send(`plz-l:${Math.round(t.x)}:${Math.round(t.y)}:${Math.round(ex)}:${Math.round(ey)}`);
    if (hit) this.attach(t.owner, hit, a + Math.PI);
  }
  private laserFx(owner: Owner, x: number, y: number, tx: number, ty: number): void {
    const fx = this.fx(owner);
    fx.bolt(x, y, tx, ty, PLASMA.hot, 9, 420, 7, 5);
    fx.bolt(x, y, tx, ty, PLASMA.white, 9, 300, 3, 14);
    fx.flash(tx, ty, 24, 10, PLASMA.hot);
    this.sfx(owner, 'plasma-arc', tx, 0.6, 0.8);
  }
  private attach(owner: Owner, f: Fighter, ang: number): void {
    const host = this.root(f);
    const there = this.orbs.filter((o) => o.owner === owner && o.host === host);
    if (there.length >= ORB_MAX) this.orbs.splice(this.orbs.indexOf(there[0]), 1);
    this.orbs.push({ owner, host, x: f.x, y: f.y, ang, until: this.now + ORB_MS * host.statusDurMult, nextTick: this.now + ORB_TICK, fastUntil: 0, brush: new Map() });
    this.fx(owner).ring(f.x, f.y, 10, ORB_R, PLASMA.orchid, 280, 9, 3);
  }
  private tickOrbs(dt: number): void {
    const now = this.now;
    this.shots = this.shots.filter((s) => {
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (!this.simulates(s.owner)) return true;
      const b = this.api.bounds;
      if (now >= s.until || s.x < b.left || s.x > b.right || s.y < b.top || s.y > b.bottom) {
        this.fx(s.owner).motes(s.x, s.y, 4, { speed: 120, size: 3.6, color: PLASMA.orchid });
        return false;
      }
      const me = this.fighter(s.owner);
      const f = this.everyone(s.owner).find((q) => (this.root(q) !== me || now >= s.safeUntil) && Math.hypot(q.x - s.x, q.y - s.y) < this.bodyR(q) + 11);
      if (!f) return true;
      this.attach(s.owner, f, Math.atan2(s.y - f.y, s.x - f.x));
      return false;
    });
    this.orbs = this.orbs.filter((o) => {
      const fast = now < o.fastUntil, h = o.host;
      o.ang += dt * (fast ? 11 : 3.4) * (this.simulates(o.owner) ? 1 : -1);
      o.x = h.x + Math.cos(o.ang) * ORB_R; o.y = h.y + Math.sin(o.ang) * ORB_R;
      if (!this.simulates(o.owner)) return this.alive(h);
      if (now >= o.until || !this.alive(h)) return false;
      if (now >= o.nextTick) {
        o.nextTick = now + (fast ? ORB_FAST_TICK : ORB_TICK);
        this.hurt(o.owner, h, ORB_DMG, o.x, o.y, true);
      }
      for (const f of this.everyone(o.owner)) {
        const key = this.root(f);
        if (key === h || now < (o.brush.get(key) ?? 0) || Math.hypot(f.x - o.x, f.y - o.y) > this.bodyR(f) + 9) continue;
        o.brush.set(key, now + 600);
        this.hurt(o.owner, f, ORB_BRUSH, o.x, o.y);
        this.fx(o.owner).discharge(f.x, f.y, 22, 4, PLASMA.orchid, 200, 9);
      }
      if (this.trisOf(o.owner).some((t) => Math.hypot(t.x - o.x, t.y - o.y) < TRI_R + 12)) {
        if (!fast) { this.fx(o.owner).ring(o.x, o.y, 6, 36, PLASMA.hot, 240, 9, 3); this.sfx(o.owner, 'electric-charge', o.x, 1.8, 0.5); o.nextTick = now; }
        o.fastUntil = now + ORB_FAST_MS;
      }
      return true;
    });
  }

  // ── Mastery: Chaos Storm, the closing walls ────────────────────────────────

  private walls(): { left: number; right: number; top: number; bottom: number; ratio: number } {
    const W = this.api.width, H = this.api.height;
    const ratio = Phaser.Math.Clamp((this.now - this.wallStart) / WALL_MS, 0, 1);
    const hw = Phaser.Math.Linear(W / 2 - WALL_PAD, WALL_FINAL_HALF, ratio), hh = Phaser.Math.Linear(H / 2 - WALL_PAD, WALL_FINAL_HALF, ratio);
    return { left: W / 2 - hw, right: W / 2 + hw, top: H / 2 - hh, bottom: H / 2 + hh, ratio };
  }
  private tickWalls(): void {
    if (!this.mastered('player') && !this.mastered('npc')) { this.wallGfx?.destroy(); this.wallGfx = null; return; }
    // Set here, not in reset(): the mastery flags are not in place yet when the kit resets.
    if (this.wallStart < 0) this.wallStart = this.now;
    const b = this.walls();
    const g = this.wallGfx ??= this.api.scene.add.graphics().setDepth(1);
    g.clear();
    PlasmaFx.drawStorm(g, this.col('player'), this.api.width, this.api.height, b, this.now / 1000);
    for (const f of new Set<Fighter>([this.api.player, this.api.npc, ...this.api.enemies])) {
      // Online, their own machine strikes them; a strike from here would land twice.
      if (!this.alive(f) || (f === this.api.npc && f.netGhost)) continue;
      if (f.x >= b.left && f.x <= b.right && f.y >= b.top && f.y <= b.bottom) continue;
      if (this.now - (this.wallHits.get(f) ?? -99999) < WALL_CD) continue;
      this.wallHits.set(f, this.now);
      const x = f.x < b.left ? b.left - 60 : f.x > b.right ? b.right + 60 : f.x, y = f.y < b.top ? b.top - 60 : f.y > b.bottom ? b.bottom + 60 : f.y;
      const fx = this.fx('player');
      fx.bolt(x, y, f.x, f.y, PLASMA.hot, 8, 220, 3);
      fx.discharge(f.x, f.y, 30, 5, PLASMA.hot, 260, 9);
      fx.ring(f.x, f.y, 10, 34, PLASMA.rose, 260, 8, 2);
      // Nobody's attack, so it strikes through co-op's friendly-fire block.
      Fighter.asNonAllyDamage(() => f.takeDamage(WALL_DMG));
    }
  }

  /** "Killed while Pure CHAOS! was up" is about when, not what with. */
  private watchKills(): void {
    if (!this.isPlasma('player')) return;
    for (const f of [this.api.npc, ...this.api.enemies]) {
      if (!f?.active || this.watched.has(f)) continue;
      this.watched.add(f);
      f.once('defeated', () => { if (this.side('player').storm) this.record('player', 'pureChaosKills'); });
    }
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.marked) { f.plasmaUnstable = false; f.plasmaIncomingMult = 1; }
    this.marked.clear();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.tris = []; this.currents = []; this.blades = []; this.seekers = []; this.shots = []; this.orbs = [];
    this.chaos.clear();
    this.winding = null;
    this.wallStart = -1;
    this.wallHits.clear();
    this.watched = new WeakSet();
    this.fxs = {};
    this.sentAt = 0;
    for (const o of BOTH) this.dropRig(o);
    this.destroyLayers();
  }
  private destroyLayers(): void {
    this.groundGfx?.destroy(); this.airGfx?.destroy(); this.wallGfx?.destroy();
    this.groundGfx = this.airGfx = this.wallGfx = null;
  }
  private dropRig(o: Owner): void {
    this.avatars[o]?.destroy(); this.avatars[o] = null;
    for (const st of ['chaos', 'pure', 'wind'] as const) { this.auras[`${o}:${st}`]?.destroy(); delete this.auras[`${o}:${st}`]; }
  }
  /** Playing something else now (a Mirror, a Splice): the field goes with them. */
  private clearSide(o: Owner): void {
    const not = (q: { owner: Owner }): boolean => q.owner !== o;
    this.tris = this.tris.filter(not); this.currents = this.currents.filter(not); this.blades = this.blades.filter(not);
    this.seekers = this.seekers.filter(not); this.shots = this.shots.filter(not); this.orbs = this.orbs.filter(not);
    for (const [f, c] of this.chaos) if (c.by === o) this.chaos.delete(f);
    if (o === 'player') this.winding = null;
    const s = this.side(o);
    s.storm = null; s.unstableUntil = 0; s.pull = null;
  }
  private idle(): boolean {
    return !this.isPlasma('player') && !this.isPlasma('npc') && !this.avatars.player && !this.avatars.npc && !this.marked.size
      && !(this.tris.length || this.currents.length || this.blades.length || this.seekers.length || this.shots.length || this.orbs.length || this.chaos.size);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) { if (this.groundGfx || this.wallGfx) this.destroyLayers(); return; }
    const dt = Math.min(0.05, delta / 1000);
    this.groundGfx ??= this.api.scene.add.graphics().setDepth(3);
    this.airGfx ??= this.api.scene.add.graphics().setDepth(8.4);
    for (const o of BOTH) {
      if (!this.isPlasma(o)) { this.clearSide(o); continue; }
      if (this.simulates(o)) { if (this.alive(this.fighter(o))) this.keepTris(o); this.tickStorm(o); }
    }
    this.npcPlan();
    this.tickCurrents(dt);
    for (const t of this.tris) {
      if (this.simulates(t.owner)) this.tickTri(t, dt);
      else { t.x += t.vx * dt; t.y += t.vy * dt; }
    }
    this.tickBlades(dt);
    this.tickChaos();
    this.tickSeekers(dt);
    this.tickOrbs(dt);
    this.tickWalls();
    this.watchKills();
    this.writeBody();
    this.syncField();
    this.statusTray();
    this.draw();
    this.updateAvatars(delta);
  }

  private statusTray(): void {
    const set = this.api.setStatusIndicator, s = this.side('player'), me = this.api.player;
    const on = this.isPlasma('player');
    set('plasma-unstable', on && this.unstable('player') ? { name: 'Unstable', emoji: '❓', color: PLASMA.pink, until: s.unstableUntil, description: 'Nothing can hurt you.' } : null);
    set('plasma-resist', on && s.stacks > 0 ? { name: 'Instability', emoji: '🔮', color: PLASMA.purple, description: `You take ${Math.round(this.resist('player') * 100)}% less damage.` } : null);
    const c = me ? this.chaos.get(me) : undefined;
    set('plasma-chaos', c ? { name: 'Chaos', emoji: '🌀', color: PLASMA.pink, until: c.at, description: 'A chaos blade is about to fly out of you.' } : null);
    const o = this.orbs.find((q) => q.host === me);
    set('plasma-orb', o ? { name: 'Plasmorb', emoji: '🪐', color: PLASMA.orchid, until: o.until, description: 'An orb is circling you and burning you.' } : null);
  }

  private aura(o: Owner, style: PlasmaAuraStyle, on: boolean, f: Fighter | undefined, delta: number, k: number, r: number): void {
    const key = `${o}:${style}` as const;
    if (!on || !this.alive(f)) { this.auras[key]?.destroy(); delete this.auras[key]; return; }
    const a = this.auras[key] ??= new PlasmaAura(this.api.scene, this.col(o), style, r, style === 'pure' ? 9 : 4);
    a.setIntensity(k);
    a.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
  }

  private updateAvatars(delta: number): void {
    for (const o of BOTH) {
      const f = this.fighter(o);
      this.aura(o, 'chaos', !!f && this.chaos.has(f), f, delta, 1, 24);
      if (!this.isPlasma(o)) {
        this.avatars[o]?.destroy(); this.avatars[o] = null;
        this.aura(o, 'pure', false, f, delta, 0, 0); this.aura(o, 'wind', false, f, delta, 0, 0);
        continue;
      }
      const av = this.avatars[o] ??= makeSkinAvatar(this.api.skinId(o), this.api.scene) ?? new PlasmaAvatar(this.api.scene, this.col(o), o);
      const s = this.side(o), q = s.storm;
      const gather = !!q && this.now < q.from;
      const wind = o === 'player' && this.winding ? Math.min(1, (this.now - this.winding.since) / SPREAD_MS) : gather ? 1 - (q.from - this.now) / FINAL_CHARGE : 0;
      const foe = o === 'player' ? null : this.api.player;
      const ang = foe ? Math.atan2(foe.y - f.y, foe.x - f.x) : Math.atan2(this.api.pointer.worldY - f.y, this.api.pointer.worldX - f.x);
      av.setFacing(ang);
      av.setIntensity(q && !gather ? 1.5 : 1);
      av.setMastered(this.mastered(o));
      av.setHold(wind > 0 ? 'brace' : null, ang);
      av.update(delta, f?.x ?? 0, f?.y ?? 0, this.alive(f) && !f.forceInvisible && !this.unstable(o) ? f.alpha : 0);
      this.aura(o, 'pure', !!q && !gather, f, delta, q ? (q.until - this.now) / 1000 : 0, 30);
      this.aura(o, 'wind', wind > 0, f, delta, wind, 24);
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx, ag = this.airGfx;
    if (!gg || !ag) return;
    gg.clear(); ag.clear();
    const now = this.now, t = now / 1000;
    for (const c of this.currents) {
      PlasmaFx.drawCurrent(ag, this.col(c.owner), c.ax, c.ay, c.bx, c.by, !c.vx && !c.vy, c.over, Phaser.Math.Clamp((c.until - now) / 400, 0.2, 1), t);
    }
    if (this.winding) {
      const p = this.api.player, col = this.col('player');
      const k = Math.min(1, (now - this.winding.since) / SPREAD_MS), spread = Phaser.Math.Linear(SPREAD_MIN, SPREAD_MAX, k);
      const a = Math.atan2(this.api.pointer.worldY - p.y, this.api.pointer.worldX - p.x);
      const u = this.clamp(p.x - Math.sin(a) * spread, p.y + Math.cos(a) * spread, 14), v = this.clamp(p.x + Math.sin(a) * spread, p.y - Math.cos(a) * spread, 14);
      arcBolt(ag, col, u.x, u.y, v.x, v.y, 14, t * 60, 2.2 + k * 1.6, PLASMA.orchid, 0.35 + k * 0.4, 10);
      for (const e of [u, v]) plasmaBead(ag, col, e.x, e.y, 6 + k * 3, t, PLASMA.orchid, 0.8, 3);
    }
    for (const q of this.tris) {
      const col = this.col(q.owner), saw = this.sawOf(q);
      if (saw) PlasmaFx.drawSaw(ag, col, q.x, q.y, splashOf(this.fighter(q.owner), SAW_R[saw]), Math.min(1, (q.sawUntil - now) / 500), t);
      const c = q.charge;
      const k = c ? Phaser.Math.Clamp((now - c.start) / CHARGE_MS, 0.02, 1) : 0;
      if (c && k > 0.25) {
        const me = this.fighter(q.owner);
        PlasmaFx.drawDashLine(gg, col, q.x, q.y, c.ang, Math.hypot(me.x - q.x, me.y - q.y) + (c.locked ? DASH_PAST : 0), k, c.locked, t);
      }
      const open = Phaser.Math.Clamp(1 - (now - q.openAt) / 420, 0, 1);
      PlasmaFx.drawPhaser(ag, col, q.x, q.y, q.face, TRI_R, t, {
        red: this.up(q.owner, 'click'), white: this.isFinal(q.owner), boost: this.boostOf(q), charge: k, locked: !!c?.locked,
        open: Math.sin(open * Math.PI), speed: Math.hypot(q.vx, q.vy),
      });
    }
    for (const b of this.blades) {
      const left = Math.max(0, (b.pivotUntil - now) / this.pivotMs(b.owner));
      // It spins round once and settles on the way it will go.
      const ang = left > 0 ? b.ang + (b.from + TAU - b.ang) * left * left : b.ang;
      PlasmaFx.drawDagger(ag, this.col(b.owner), b.x, b.y, ang, t, left);
    }
    for (const s of this.seekers) PlasmaFx.drawSeeker(ag, this.col(s.owner), s.x, s.y, s.trail, s.hostile, t, s.strong);
    for (const s of this.shots) PlasmaFx.drawPlasmorb(ag, this.col(s.owner), s.x, s.y, t, null);
    for (const o of this.orbs) {
      PlasmaFx.drawPlasmorb(ag, this.col(o.owner), o.x, o.y, t, { cx: o.host.x, cy: o.host.y, r: ORB_R, ang: o.ang, dir: this.simulates(o.owner) ? 1 : -1, fast: now < o.fastUntil ? 1 : 0 });
    }
    for (const o of BOTH) {
      const f = this.fighter(o), s = this.side(o);
      if (this.isPlasma(o) && this.unstable(o) && this.alive(f) && !f.forceInvisible) PlasmaFx.drawUnstable(ag, f.x, f.y, s.seed, (s.unstableUntil - now) / UNSTABLE_MS, t);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  /** Space does not dash: it is this kit's. */
  claimsSpace(): boolean { return this.isPlasma('player'); }

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    const p = this.api.player;
    if (!this.isPlasma('player') || !this.alive(p)) { this.winding = null; return; }
    const { eKey, rKey, fKey, qKey, masteryKey, spaceKey } = this.api;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const denied = (): void => Sfx.play('ui-denied', { volume: 0.3 });

    if (just(spaceKey) && !this.pressSpace('player')) denied();
    if (pointer.leftButtonDown()) p.castAbility(PLASMA_ID.click, ctx());

    // E: hold for width, let go to launch; pressed while one is travelling, it stops it.
    if (just(eKey) && !this.winding && !this.halt('player')) {
      if (p.getCooldownRatio(PLASMA_ID.e) >= 1 && Date.now() >= p.disarmedUntil && Date.now() >= p.silencedUntil) this.winding = { since: this.now };
      else denied();
    }
    if (this.winding && !eKey.isDown) {
      const k = Math.min(1, (this.now - this.winding.since) / SPREAD_MS);
      this.winding = null;
      this.doCurrent('player', mouseX, mouseY, Phaser.Math.Linear(SPREAD_MIN, SPREAD_MAX, k));
      p.triggerCooldown(PLASMA_ID.e);
    }
    if (just(rKey) && !p.castAbility(PLASMA_ID.r, ctx())) denied();
    if (just(fKey) && !p.castAbility(PLASMA_ID.f, ctx())) denied();
    if (just(qKey) && !p.castAbility(PLASMA_ID.q, ctx())) denied();
    if (this.hasOrb('player') && just(masteryKey)) {
      if (this.orbReady('player') && Date.now() >= p.disarmedUntil) this.doPlasmorb('player', mouseX, mouseY);
      else denied();
    }
  }

  cancelCharges(f: Fighter): string[] {
    const out: string[] = [];
    for (const o of BOTH) {
      if (this.fighter(o) !== f || !this.isPlasma(o)) continue;
      if (o === 'player' && this.winding) { this.winding = null; out.push('Plasma Current'); }
      const mine = this.trisOf(o).filter((t) => t.charge);
      if (mine.length) { for (const t of mine) t.charge = null; out.push('Unstable Charge'); }
      const s = this.side(o);
      if (s.storm && this.now < s.storm.from) { s.storm = null; out.push('Pure CHAOS!'); }
    }
    return out;
  }

  getBarRatio(abilityId: string): number | null {
    if (abilityId !== PLASMORB_ID || !this.isPlasma('player')) return null;
    return Phaser.Math.Clamp(1 - (this.side('player').orbReady - this.now) / ORB_CD, 0, 1);
  }

  // ── Online ─────────────────────────────────────────────────────────────────

  /** The whole field on one line. Groups are split by `|`, things by `;`, numbers by `,`. */
  private syncField(): void {
    if (!this.online || !this.isPlasma('player') || this.now - this.sentAt < SYNC_MS) return;
    this.sentAt = this.now;
    const now = this.now, s = this.side('player'), q = s.storm, foe = this.api.npc;
    const line = (rows: number[][]): string => rows.map((r) => r.map((n) => Math.round(n * 100) / 100).join(',')).join(';');
    const left = (u: number): number => Math.max(0, Math.round(u - now));
    const mine = <T extends { owner: Owner }>(l: T[]): T[] => l.filter((o) => o.owner === 'player');
    const I = Math.round;
    this.send(`plz-w:${[
      line([[left(s.unstableUntil), s.seed, q ? left(q.until) : 0, q ? left(q.from) : 0, q?.final ? 1 : 0, left(this.chaos.get(this.api.player)?.at ?? 0), left(this.chaos.get(foe)?.at ?? 0)]]),
      line(mine(this.tris).map((t) => [t.id, I(t.x), I(t.y), I(t.vx), I(t.vy), t.face, this.boostOf(t), this.sawOf(t), t.charge ? left(t.charge.goAt) + 1 : 0, t.charge?.locked ? 1 : 0, t.charge?.ang ?? 0, now - t.openAt < 200 ? 1 : 0])),
      line(mine(this.currents).map((c) => [c.id, I(c.ax), I(c.ay), I(c.bx), I(c.by), I(c.vx), I(c.vy)])),
      line(mine(this.blades).map((b) => [b.id, I(b.x), I(b.y), b.ang, b.from, left(b.pivotUntil)])),
      line(mine(this.seekers).map((k) => [I(k.x), I(k.y), I(k.vx), I(k.vy), k.hostile ? 1 : 0, k.strong ? 1 : 0])),
      line(mine(this.shots).map((k) => [I(k.x), I(k.y), I(k.vx), I(k.vy)])),
      line(mine(this.orbs).map((o) => [o.host === this.api.player ? 0 : 1, o.ang, left(o.until), left(o.fastUntil)])),
    ].join('|')}`);
  }

  private readField(text: string): void {
    const now = this.now, s = this.side('npc');
    const [head, tris, currents, blades, seekers, shots, orbs] = text.split('|').map((g) => (g ? g.split(';').slice(0, 40).map((r) => r.split(',').map((n) => Number(n) || 0)) : []));
    const flip = (a: number): number => Math.PI - a;
    const h = head?.[0];
    if (!h) return;
    const wasUnstable = this.unstable('npc');
    s.unstableUntil = now + Math.min(UNSTABLE_MS, h[0]); s.seed = h[1];
    if (h[0] && !wasUnstable) this.unstableFx('npc');
    s.storm = h[2] ? { from: now + h[3], until: now + h[2], next: Infinity, gap: 0, final: !!h[4] } : null;
    for (const [f, ms] of [[this.api.npc, h[5]], [this.api.player, h[6]]] as const) {
      if (ms) this.chaos.set(f, { by: 'npc', at: now + ms }); else if (this.chaos.get(f)?.by === 'npc') this.chaos.delete(f);
    }
    const old = new Map(this.tris.filter((t) => t.owner === 'npc').map((t) => [t.id, t]));
    this.tris = this.tris.filter((t) => t.owner !== 'npc').concat((tris ?? []).map((r) => {
      const was = old.get(-r[0]), x = this.mx(r[1]), y = r[2];
      // Eased rather than snapped, unless it is far out.
      const ease = was && Math.hypot(was.x - x, was.y - y) < 140 ? 0.6 : 1;
      return {
        id: -r[0], owner: 'npc', x: was ? was.x + (x - was.x) * ease : x, y: was ? was.y + (y - was.y) * ease : y, vx: -r[3], vy: r[4], face: flip(r[5]),
        boost: r[6] as 0 | 1 | 2, boostUntil: r[6] ? now + 400 : 0, nextZap: Infinity, on: new Set(), saw: r[7] as 0 | 1 | 2, sawUntil: r[7] ? now + 600 : 0, nextSaw: Infinity,
        charge: r[8] ? { goAt: now + r[8], start: now + r[8] - CHARGE_MS, locked: !!r[9], ang: flip(r[10]), rebound: false } : null,
        dash: null, hits: new Map(), openAt: r[11] ? (was && now - was.openAt < 420 ? was.openAt : now) : was?.openAt ?? -9999,
      } satisfies Tri as Tri;
    }));
    this.currents = this.currents.filter((c) => c.owner !== 'npc').concat((currents ?? []).map((r) => ({
      id: -r[0], owner: 'npc', ax: this.mx(r[1]), ay: r[2], bx: this.mx(r[3]), by: r[4], vx: -r[5], vy: r[6], born: now, until: now + 1000, tick: 0, over: false,
    })));
    this.blades = this.blades.filter((b) => b.owner !== 'npc').concat((blades ?? []).map((r) => ({
      id: -r[0], owner: 'npc', x: this.mx(r[1]), y: r[2], ang: flip(r[3]), from: flip(r[4]), pivotUntil: r[5] ? now + r[5] : 0, pivots: 0, hits: new Map(),
    })));
    this.seekers = this.seekers.filter((k) => k.owner !== 'npc').concat((seekers ?? []).map((r) => {
      const x = this.mx(r[0]);
      return { owner: 'npc', x, y: r[1], vx: -r[2], vy: r[3], target: null, hostile: !!r[4], strong: !!r[5], until: Infinity, trail: [2, 1].map((i) => ({ x: x + r[2] * i * 0.04, y: r[1] - r[3] * i * 0.04 })) };
    }));
    this.shots = this.shots.filter((k) => k.owner !== 'npc').concat((shots ?? []).map((r) => ({ owner: 'npc', x: this.mx(r[0]), y: r[1], vx: -r[2], vy: r[3], until: Infinity, safeUntil: 0 })));
    this.orbs = this.orbs.filter((o) => o.owner !== 'npc').concat((orbs ?? []).map((r) => {
      const host = r[0] ? this.api.player : this.api.npc;
      return { owner: 'npc', host, x: host.x, y: host.y, ang: flip(r[1]), until: now + r[2], nextTick: Infinity, fastUntil: now + r[3], brush: new Map() };
    }));
  }

  replayNet(id: string): boolean {
    if (id === PLASMORB_ID) { if (this.isPlasma('npc')) this.doPlasmorb('npc', 0, 0); return true; }
    if (!id.startsWith('plz-')) return false;
    if (!this.isPlasma('npc')) return true;
    const cut = id.indexOf(':');
    const n = id.slice(cut + 1).split(':').map((v) => Number(v) || 0);
    switch (id.slice(0, cut)) {
      case 'plz-w': this.readField(id.slice(cut + 1)); break;
      case 'plz-z': this.zapFx('npc', this.mx(n[0]), n[1], this.mx(n[2]), n[3]); break;
      case 'plz-l': this.laserFx('npc', this.mx(n[0]), n[1], this.mx(n[2]), n[3]); break;
      case 'plz-b': this.blast('npc', this.mx(n[0]), n[1], Math.min(160, n[2])); break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every check kit-side:
  //   Current → phaser: with an unboosted phaser and a current out, it pulls the phaser through it (`npcPullAim`).
  //   Current → itself: it stops the current once it lies across the target (`npcPlan`).
  //   Phaser ↔ target ↔ self: Unstable Charge only when the target stands on the dash's line (`npcLined`),
  //     then it holds one way across that line and is clear when the dash comes (`npcSidestep`).
  //   Pure CHAOS! only with a phaser close enough to the target for the orbs to pick them.
  //   Blade → saw (F+): thrown when a phaser is close to it. Plasmorb: prefers a boosted phaser's laser.
  //   Instability: against a shot or its own phaser about to land, not on cooldown.

  private npcBlocked(f: Fighter): boolean { return Date.now() < f.stunnedUntil || this.now < f.frozenUntil || Date.now() < f.disarmedUntil; }

  /** Pulling is many pulses a second and the bot decides a few times one, so it says where and this does it. */
  private npcPlan(): void {
    const s = this.side('npc'), f = this.fighter('npc');
    if (!this.isPlasma('npc') || !this.simulates('npc') || !this.alive(f) || this.npcBlocked(f)) return;
    if (s.pull && this.now < s.pull.until) f.castAbility(PLASMA_ID.click, this.api.buildNpcContext(s.pull.x, s.pull.y));
    const p = this.api.player;
    for (const c of this.currents) {
      if (c.owner !== 'npc' || (!c.vx && !c.vy) || segDist(p.x, p.y, c.ax, c.ay, c.bx, c.by) > 12) continue;
      c.stops ??= Math.random() >= this.api.npcSlack;
      if (c.stops) this.halt('npc');
    }
  }
  private npcPullAim(b: KitBot): Pt {
    const t = this.trisOf('npc').reduce<Tri | null>((a, q) => (!a || Math.hypot(q.x - b.target.x, q.y - b.target.y) < Math.hypot(a.x - b.target.x, a.y - b.target.y) ? q : a), null);
    if (!t) return { x: b.aimX, y: b.aimY };
    if (!this.boostOf(t)) {
      const c = this.currents.find((q) => q.owner === 'npc' && !q.vx && !q.vy);
      if (c) {
        const mx = (c.ax + c.bx) / 2, my = (c.ay + c.by) / 2, a = Math.atan2(my - t.y, mx - t.x);
        if (Math.hypot(mx - t.x, my - t.y) < 380) return { x: mx + Math.cos(a) * 70, y: my + Math.sin(a) * 70 };
      }
    }
    // Round itself, not through itself.
    if (segDist(b.self.x, b.self.y, t.x, t.y, b.aimX, b.aimY) < TRI_R + this.bodyR(b.self) + 14) {
      const a = Math.atan2(b.aimY - t.y, b.aimX - t.x), side = (b.self.x - t.x) * -Math.sin(a) + (b.self.y - t.y) * Math.cos(a) > 0 ? -1 : 1;
      return { x: b.self.x - Math.sin(a) * side * 110, y: b.self.y + Math.cos(a) * side * 110 };
    }
    return { x: b.aimX, y: b.aimY };
  }
  /** The target stands between a phaser and the bot, or right behind the bot on the same line. */
  private npcLined(b: KitBot): boolean {
    return this.trisOf('npc').some((t) => {
      const a = Math.atan2(b.self.y - t.y, b.self.x - t.x), d = Math.hypot(b.self.x - t.x, b.self.y - t.y) + DASH_PAST * 0.7;
      return segDist(b.target.x, b.target.y, t.x, t.y, t.x + Math.cos(a) * d, t.y + Math.sin(a) * d) < 46;
    });
  }
  private npcSidestep(b: KitBot): boolean {
    const t = this.trisOf('npc').find((q) => (q.charge && q.charge.goAt - this.now < 650) || q.dash);
    if (!t) return false;
    const a = t.charge?.ang ?? t.face, mid = this.api.bounds;
    // Whichever way there is more room.
    const nx = -Math.sin(a), ny = Math.cos(a), way = nx * (mid.centerX - b.self.x) + ny * (mid.centerY - b.self.y) >= 0 ? 1 : -1;
    b.moveToward(b.self.x + nx * way * 160, b.self.y + ny * way * 160);
    return true;
  }
  private npcThreat(): boolean {
    const f = this.fighter('npc');
    const shot = (this.api.projectiles.getChildren() as Projectile[]).some((p) => {
      if (!p.active || !p.isFromPlayer || p.isHeal) return false;
      const v = (p.body as Phaser.Physics.Arcade.Body | null)?.velocity, d = Math.hypot(p.x - f.x, p.y - f.y);
      return !!v && d < 110 && (f.x - p.x) * v.x + (f.y - p.y) * v.y > 0.88 * d * Math.hypot(v.x, v.y);
    });
    return shot || this.tris.some((t) => t.dash && Math.hypot(t.x - f.x, t.y - f.y) < 190 && !t.dash.hit.has(f))
      || this.seekers.filter((k) => k.target === f && Math.hypot(k.x - f.x, k.y - f.y) < 90).length >= 3;
  }

  bot(b: KitBot): string | null {
    const s = this.side('npc'), mine = this.trisOf('npc');
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const near = (r: number): Tri | undefined => mine.find((t) => Math.hypot(t.x - b.target.x, t.y - b.target.y) < r);
    if (!this.npcBlocked(b.self) && Math.random() >= this.api.npcSlack && this.npcThreat()) this.pressSpace('npc');
    const stepping = this.npcSidestep(b);
    const aim = this.npcPullAim(b);
    s.pull = { ...aim, until: this.now + 450 };

    if (!b.skipSpecials) {
      if (!s.storm && near(VOLLEY_RANGE - 25)) { const c = cast(PLASMA_ID.q); if (c) return c; }
      if (this.hasOrb('npc') && this.orbReady('npc') && !this.npcBlocked(b.self)) {
        const t = mine.find((q) => this.boostOf(q)) ?? near(260);
        const clear = t && segDist(b.self.x, b.self.y, t.x, t.y, b.target.x, b.target.y) > this.bodyR(b.self) + 14;
        if (t && clear) { this.doPlasmorb('npc', b.aimX, b.aimY); return PLASMORB_ID; }
      }
      if (!stepping && !mine.some((t) => t.charge || t.dash) && this.npcLined(b)) { const c = cast(PLASMA_ID.r); if (c) return c; }
      if (b.dist < 420) { const c = cast(PLASMA_ID.e, b.target.x, b.target.y); if (c) return c; }
      const saw = this.up('npc', 'f') && mine.some((t) => !this.sawOf(t) && Math.hypot(t.x - b.self.x, t.y - b.self.y) < 150);
      if (b.dist < 300 || saw) { const c = cast(PLASMA_ID.f); if (c) return c; }
    }
    return null;
  }
}
