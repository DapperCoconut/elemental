import Phaser from 'phaser';
import { splashOf, type Fighter } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import { clearDebuffs, hasDebuff, stripBuffs } from '../../combat/StatusEffects';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, KitObjective, Owner } from './KitModule';
import {
  CR, CorrosionAvatar, CorrosionColorFn, drawAnchor, drawBarPlate, drawBlast, drawChain, drawCurrentGuide,
  drawCurrentWave, drawMine, drawPlate, drawRustBurst, drawRustWheel, drawWhirlpool,
} from './CorrosionVisuals';

const BOTH: Owner[] = ['player', 'npc'];
const TAU = Math.PI * 2;

export const CORROSION_ELEMENT_ID = 'corrosion';
export const CORROSION_ID = {
  current: 'crs-current',
  rust: 'crs-rust',
  misfire: 'crs-misfire',
  mines: 'crs-mines',
  mount: 'crs-mount',
};

export interface CorrosionExtras { stripTop: () => number }

type Slot = 'e' | 'r' | 'f' | 'q';
const SLOTS: Slot[] = ['e', 'r', 'f', 'q'];
const SLOT_KEY: Record<Slot, string> = { e: 'E', r: 'R', f: 'F', q: 'Q' };
type RustKind = 'destroy' | 'purify' | 'lockdown' | 'drain' | 'breaker';
const RUSTS: RustKind[] = ['destroy', 'purify', 'lockdown', 'drain', 'breaker'];
const RUST_LABEL: Record<RustKind, string> = {
  destroy: 'Destroy', purify: 'Purify', lockdown: 'Lockdown', drain: 'Drain', breaker: 'Breaker',
};

// ── Passive: Anchored ─────────────────────────────────────────────────────────
const ROPE_L = 74;
const ANCHOR_R = 16;
/** The diver hauls the anchor around: a little slower everywhere. */
const ANCHOR_SLOW = 0.88;
/** Above this the anchor is swinging clear of the floor (light drag); below it, it drags. */
const LIFT_SPEED = 150;
const DRAG_FLOOR = 520;
const DRAG_AIR = 50;
const DRAG_AIR_K = 0.22;
const MAX_ANCHOR_SPEED = 640;
/** Stopping dead after a run flings the anchor on ahead. */
const RUN_MIN_S = 0.45;
const FLING_BASE = 240;
const FLING_PER_S = 180;
const FLING_MAX_S = 1.5;
/** A flying anchor that hits the end of its chain tugs the diver after it. */
const TUG_MIN_REL = 120;
const TUG_K = 0.13;
const TUG_MAX = 46;
const REEL_SPEED = 260;
const HIT_SPEED = 170;
const HIT_DMG_K = 0.04;
const HIT_DMG_MIN = 4;
const HIT_DMG_MAX = 28;
const HIT_CD_MS = 450;
const MINE_TRIGGER_SPEED = 110;

// ── Click: Wild Current ───────────────────────────────────────────────────────
const CURRENT_MAX_LEN = 440;
const CURRENT_MIN_LEN = 30;
const CURRENT_DEFAULT_LEN = 240;
const RESAMPLE = 8;
const WAVE_SPEED = 560;
const WAVE_W = 30;
const WAVE_DMG = 9;
const WAVE_PUSH = 130;
const WAVE_SELF_PUSH = 50;
const WAVE_ANCHOR_KICK = 460;
const WAVE_FADE_MS = 360;
const WEAKEN_STEP = 0.01;
const WEAKEN_MAX = 0.5;
/** Damage the Corrosion user takes this soon after the enemy uses a weakened ability is softened. */
const WEAKEN_WINDOW_MS = 2500;

// ── E: Rust ───────────────────────────────────────────────────────────────────
const RUST_MS = 24000;
const RUST_TAP_MS = 250;
const DESTROY_R = 130;
const DESTROY_DMG = 14;
const LOCKDOWN_MS = 1000;
const DRAIN_FRAC = 0.1;
const BREAKER_MS = 500;
const INVASION_RUST_R = 240;

// ── R: Misfire ────────────────────────────────────────────────────────────────
const MISFIRE_CD_MULT = 1.2;
const MISFIRE_AIM_DIST = 160;
const INVASION_MISFIRE_R = 260;
const INVASION_MISFIRE_STUN = 800;
const INVASION_MISFIRE_DMG = 8;

// ── F: Minefield ──────────────────────────────────────────────────────────────
const MINE_COUNT = 8;
const MINE_MAX = 16;
const MINE_LIFE_MS = 30000;
const MINE_ARM_MS = 600;
const MINE_R = 12;
const MINE_SAFE_R = 110;
const MINE_SPACING = 60;
const MINE_BLAST_R = 95;
const MINE_DMG = 24;
/** The enemy's selected ability "hits" mines this close to them when they use it… */
const SEL_MINE_R = 130;
/** …and their shots set mines off for this long after. */
const SEL_WINDOW_MS = 1200;
const BLAST_MS = 520;

// ── Q: Mount ──────────────────────────────────────────────────────────────────
const WHIRL_MS = 4500;
const WHIRL_R = 300;
const WHIRL_TICK_MS = 500;
const WHIRL_DMG = 3;
const INVASION_WHIRL_PULL_R = 420;
const PLATE_MS = 20000;
const PLATE_FLY_MS = 600;
const PLATE_PICK_R = 16;
const PLATE_MIN_FROM = 150;
const MOUNT_SLOW = 0.75;
const MOUNT_SLOW_MS = 8000;

// Focuses
/** Ballast: a long chain and an anchor that hits harder and keeps swinging. */
const BALLAST_ROPE = 111;
const BALLAST_HIT = 1.75;
const BALLAST_KEEP = 0.9;
/** Daisy Chain: more mines, and one blast sets off the next. */
const DAISY_COUNT = 12;
const DAISY_MAX = 24;
const DAISY_REACH = 150;
const DAISY_FUSE_MS = 130;
const DAISY_DMG = 12;
const DAISY_WAVE_DMG = 5;
const DAISY_RUST_MS = 14000;
/** Tetanus: rust takes two abilities, for longer, picked on the bar or not. */
const TETANUS_RUST_MS = 36000;
const TETANUS_LOCKDOWN_MS = 700;
/** Ballast and Tetanus carry fewer mines. */
const FEW_MINES = 4;

// ── HUD ───────────────────────────────────────────────────────────────────────
const BAR_W = 108;
const BAR_H = 34;
const BAR_GAP = 6;

interface Pt { x: number; y: number }
interface Anchor {
  x: number; y: number; vx: number; vy: number; ang: number; init: boolean; ropeLen: number; planted: boolean;
  prevX: number; prevY: number; runTime: number; runDir: number; moving: boolean;
}
interface Wave {
  owner: Owner; pts: Pt[]; head: number; doneAt: number; hit: Set<Fighter>; selfHit: boolean; anchorHit: boolean;
}
interface Mine { id: number; owner: Owner; x: number; y: number; born: number; until: number; seed: number; chainAt?: number }
interface Blast { owner: Owner; x: number; y: number; r: number; born: number; seed: number }
interface WhirlVictim { f: Fighter; ang: number; r: number; phase: number }
interface Whirl { at: number; endAt: number; cx: number; cy: number; victims: WhirlVictim[]; nextTick: number }
interface Plate {
  victim: Fighter; abilityId: string; label: string; fx: number; fy: number; x: number; y: number;
  born: number; until: number; seed: number; text: Phaser.GameObjects.Text | null;
}
interface Push { f: Fighter; dx: number; dy: number; born: number; ms: number; done: number }
interface Fx { owner: Owner; kind: 'rust' | 'misfire'; x: number; y: number; born: number; ms: number; seed: number }

interface Side {
  selected: Slot;
  rust: Record<Slot, { kind: RustKind; until: number } | null>;
  /** Weaken on the foe's abilities, by slot (0…0.5). */
  weaken: Record<Slot, number>;
  foeCastAt: Record<Slot, number>;
  castCounts: Record<Slot, number>;
  selWindowUntil: number;
  lastPick: RustKind;
  pendingRust: RustKind | null;
  pendingPath: Pt[] | null;
  anchor: Anchor;
  whirl: Whirl | null;
  armorOwed: boolean;
}
const makeAnchor = (): Anchor => ({
  x: 0, y: 0, vx: 0, vy: 0, ang: 0, init: false, ropeLen: ROPE_L, planted: false,
  prevX: 0, prevY: 0, runTime: 0, runDir: 0, moving: false,
});
const slotRecord = <T>(v: T): Record<Slot, T> => ({ e: v, r: v, f: v, q: v });
const makeSide = (): Side => ({
  selected: 'e', rust: slotRecord(null), weaken: slotRecord(0), foeCastAt: slotRecord(-1e9), castCounts: slotRecord(0),
  selWindowUntil: 0, lastPick: 'lockdown', pendingRust: null, pendingPath: null, anchor: makeAnchor(), whirl: null,
  armorOwed: false,
});

/**
 * Corrosion — a deep-sea diver in old riveted metal armour, an anchor on a chain behind him.
 *
 * - **Scuba Armor** — the Corrosion body is `unstoppable` and has every debuff and ability lock
 *   washed off it each frame (on the sim that owns the body).
 * - **Rusted Bar** — the player picks one of the enemy's E/R/F/Q on a bar at the top of the
 *   screen. Every enemy cast funnels through `Fighter`'s `'cast'` event; the kit listens on both
 *   duellists and reacts when the foe uses the selected ability.
 * - **Anchored** — a kit-owned anchor on an inextensible chain (position projection + radial
 *   velocity correction), light drag while it swings clear of the floor, a fling when the diver
 *   stops dead after a run, and a tug on the diver when a flying anchor reaches the chain's end.
 * - **Wild Current** — a drawn polyline; a wave front runs it once, hitting, pushing and weakening
 *   (`Fighter.corrosionIncomingMult` on the Corrosion body, for damage soon after the enemy uses
 *   the weakened ability — damage carries no ability id, so a cast window stands in for it).
 * - **Rust** — one rust per slot, 24s, fired from the cast listener.
 * - **Misfire** — the body owner's sim makes the foe `castAbility` the selected ability.
 * - **Minefield** — mines decided and detonated by the caster's sim.
 * - **Mount** — a whirlpool moves the victim on the sim that owns its body; then plates (ability
 *   locks, `Fighter.unlockAbility` on pickup) and `Fighter.corrosionSlowMult`.
 *
 * Online (attacker-authoritative): damage is the Corrosion sim's; anything done *to* a body (pushes,
 * stuns, purges, forced casts, whirling, locks, slow) runs on the sim that owns it, from the replayed
 * cast. Relays, all `crx-`: `sel:slot`, `pk:kind` (the rust about to be cast), `path:x,y;…` (the
 * current about to be cast), `wk:slot:pct` (weaken), `mn:id,x,y;…` / `mx:id` (mines and blasts),
 * and from the victim's side `pl:id,x,y;…` / `pu:id` (plates and pickups).
 */
export class CorrosionKit implements KitModule {
  readonly id = CORROSION_ELEMENT_ID;
  private api: KitArenaApi & CorrosionExtras;
  private readonly pcol: CorrosionColorFn;
  private readonly ncol: CorrosionColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private anchorGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;
  private barTexts: Phaser.GameObjects.Text[] = [];
  private wheelTexts: Phaser.GameObjects.Text[] = [];

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private waves: Wave[] = [];
  private mines: Mine[] = [];
  private blasts: Blast[] = [];
  private plates: Plate[] = [];
  private pushes: Push[] = [];
  private fx: Fx[] = [];
  private hitCd = new Map<Fighter, number>();
  private stunUntil = new Map<Fighter, number>();
  private slowUntil = new Map<Fighter, number>();
  private slowed = new Set<Fighter>();
  private listeners = new Map<Fighter, (id: string) => void>();
  private weakened = new Set<Fighter>();
  private mineSeq = 1;

  // Player input
  private drawing: Pt[] | null = null;
  private prevLeft = false;
  private barLatch = false;
  private wheelOpenAt = -1;
  private wheelHover = -1;
  private t = 0;

  constructor(api: KitArenaApi & CorrosionExtras) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): CorrosionColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }

  private focus(owner: Owner, name: 'ballast' | 'daisychain' | 'tetanus'): boolean {
    return this.api.hasFocus(owner, `corrosion-${name}`);
  }
  private ropeL(owner: Owner): number { return this.focus(owner, 'ballast') ? BALLAST_ROPE : ROPE_L; }
  private mineCount(owner: Owner): number {
    if (this.focus(owner, 'daisychain')) return DAISY_COUNT;
    return this.focus(owner, 'ballast') || this.focus(owner, 'tetanus') ? FEW_MINES : MINE_COUNT;
  }
  private rustMs(owner: Owner): number {
    return this.focus(owner, 'tetanus') ? TETANUS_RUST_MS : this.focus(owner, 'daisychain') ? DAISY_RUST_MS : RUST_MS;
  }

  private isCrs(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === CORROSION_ELEMENT_ID : this.api.npcElementId === CORROSION_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  /** The duel opponent whose abilities the bar reads, or null in an Invasion. */
  private foeOf(owner: Owner): Fighter | null {
    if (this.api.isInvasion) return null;
    const f = owner === 'player' ? this.api.npc : this.api.player;
    return this.alive(f) ? f : null;
  }

  private send(id: string): void { if (this.online) this.api.broadcast(id); }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof CorrosionAvatar) av.flare = 1;
  }

  private aimPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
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

  private randomSpot(pad: number, avoid: Pt[], minFrom: number, spacing: Pt[], minSpacing: number): Pt {
    const b = this.api.bounds;
    let best: Pt = { x: b.centerX, y: b.centerY };
    let bestScore = -Infinity;
    for (let i = 0; i < 28; i++) {
      const p = { x: Phaser.Math.Between(b.left + pad, b.right - pad), y: Phaser.Math.Between(b.top + pad, b.bottom - pad) };
      const dAvoid = Math.min(Infinity, ...avoid.map((a) => Math.hypot(a.x - p.x, a.y - p.y)));
      const dSpace = Math.min(Infinity, ...spacing.map((a) => Math.hypot(a.x - p.x, a.y - p.y)));
      if (dAvoid >= minFrom && dSpace >= minSpacing) return p;
      const score = Math.min(dAvoid / minFrom, dSpace / minSpacing);
      if (score > bestScore) { bestScore = score; best = p; }
    }
    return best;
  }

  /** Every Corrosion hit on a fighter goes through here — and only on the sim that decides it. */
  private hurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number, dot = false): void {
    if (!this.simulates(owner) || !this.alive(t) || dmg <= 0) return;
    t.lastDamageOwner = owner;
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: this.fighter(owner), sourceX: x, sourceY: y, dot });
  }

  /** Shove a body over `ms` (only the machine that owns the body moves it). */
  private push(f: Fighter, ang: number, px: number, ms: number): void {
    if (!this.owns(f) || f.knockbackImmune || px <= 0) return;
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
      if (this.alive(p.f) && this.owns(p.f) && !this.whirled(p.f)) {
        const q = this.clamp(p.f.x + p.dx * step, p.f.y + p.dy * step);
        p.f.setPosition(q.x, q.y);
      }
      if (k >= 1) this.pushes.splice(i, 1);
    }
  }

  /** A hard stun on a body this sim owns. */
  private stun(f: Fighter, ms: number): void {
    if (!this.owns(f) || !this.alive(f) || f.unstoppable || ms <= 0) return;
    f.applyDisarm(ms);
    f.stunnedUntil = Math.max(f.stunnedUntil, Date.now() + ms);
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
    this.stunUntil.set(f, Math.max(this.stunUntil.get(f) ?? 0, this.now + ms));
    this.pushes = this.pushes.filter((p) => p.f !== f);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
  }

  /** The enemy's ability on a bar slot. */
  private abilityOn(f: Fighter, slot: Slot): { id: string; name: string } | null {
    const a = f.element.abilities.find((x) => x.displayKey === SLOT_KEY[slot]);
    return a ? { id: a.id, name: a.name } : null;
  }

  private slotOf(f: Fighter, abilityId: string): Slot | null {
    const a = f.element.abilities.find((x) => x.id === abilityId);
    if (!a) return null;
    return SLOTS.find((s) => SLOT_KEY[s] === a.displayKey) ?? null;
  }

  private victimOf(p: Projectile): Owner { return p.isFromPlayer ? 'npc' : 'player'; }

  // ── The selected ability ───────────────────────────────────────────────────

  /** Pick a bar slot (the player's choice, or the bot's). */
  select(owner: Owner, slot: Slot): void {
    const s = this.side(owner);
    if (s.selected === slot) return;
    s.selected = slot;
    if (owner === 'player') { this.send(`crx-sel:${slot}`); Sfx.play('ui-click', { volume: 0.35, rate: 0.8 }); }
  }

  private syncListeners(): void {
    const want = new Set<Fighter>();
    if (BOTH.some((o) => this.isCrs(o))) for (const f of [this.api.player, this.api.npc]) if (f) want.add(f);
    for (const [f, fn] of [...this.listeners]) {
      if (want.has(f)) continue;
      f.off('cast', fn);
      this.listeners.delete(f);
    }
    for (const f of want) {
      if (this.listeners.has(f)) continue;
      const fn = (id: string): void => this.onCast(f, id);
      f.on('cast', fn);
      this.listeners.set(f, fn);
    }
  }

  private onCast(f: Fighter, abilityId: string): void {
    const now = this.now;
    for (const owner of BOTH) {
      if (!this.isCrs(owner) || this.foeOf(owner) !== f) continue;
      const slot = this.slotOf(f, abilityId);
      if (!slot) continue;
      const s = this.side(owner);
      const r = s.rust[slot];
      s.foeCastAt[slot] = now;
      s.castCounts[slot]++;
      if (slot !== s.selected) {
        if (r && now < r.until && this.focus(owner, 'tetanus')) this.fireRust(owner, f, r.kind, abilityId);
        continue;
      }
      s.selWindowUntil = now + SEL_WINDOW_MS;
      // The selected ability "hits" the mines around its user.
      if (this.simulates(owner)) {
        for (const m of [...this.mines]) {
          if (m.owner === owner && now - m.born >= MINE_ARM_MS && Math.hypot(m.x - f.x, m.y - f.y) <= SEL_MINE_R) this.detonate(m);
        }
      }
      if (r && now < r.until) this.fireRust(owner, f, r.kind, abilityId);
    }
  }

  // ── Passive: Scuba Armor ───────────────────────────────────────────────────

  private tickArmor(): void {
    const wall = Date.now();
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      const s = this.side(owner);
      if (!f) continue;
      if (this.isCrs(owner) && this.owns(f) && this.alive(f)) {
        if (!f.unstoppable) { f.unstoppable = true; s.armorOwed = true; }
        if (hasDebuff(f, wall, this.now)) clearDebuffs(f);
        if (f.lockedAbilities().length) f.clearLocks();
        f.corrosionSlowMult = 1;
      } else if (s.armorOwed) {
        f.unstoppable = false;
        s.armorOwed = false;
      }
    }
  }

  // ── Passive: Anchored ──────────────────────────────────────────────────────

  private tickAnchors(dt: number): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const a = s.anchor;
      const f = this.fighter(owner);
      if (!this.isCrs(owner) || !f) { a.init = false; continue; }
      if (!a.init || Math.hypot(f.x - a.prevX, f.y - a.prevY) > 140) {
        const back = f.facingAngle + Math.PI;
        Object.assign(a, makeAnchor(), {
          x: f.x + Math.cos(back) * this.ropeL(owner) * 0.8, y: f.y + Math.sin(back) * this.ropeL(owner) * 0.8,
          ang: back, init: true, prevX: f.x, prevY: f.y,
        });
        continue;
      }
      // The diver's own velocity, from how far the body moved.
      let fvx = (f.x - a.prevX) / Math.max(dt, 1e-3);
      let fvy = (f.y - a.prevY) / Math.max(dt, 1e-3);
      const fsp = Math.hypot(fvx, fvy);
      if (fsp > 700) { fvx *= 700 / fsp; fvy *= 700 / fsp; }
      a.prevX = f.x;
      a.prevY = f.y;

      if (s.whirl) {
        // Planted in the middle of the whirlpool.
        a.planted = true;
        a.x += (s.whirl.cx - a.x) * Math.min(1, dt * 8);
        a.y += (s.whirl.cy - a.y) * Math.min(1, dt * 8);
        a.vx = a.vy = 0;
        a.ang += dt * 0.5;
        continue;
      }
      if (a.planted) {
        a.planted = false;
        a.ropeLen = Math.max(this.ropeL(owner), Math.hypot(a.x - f.x, a.y - f.y));
      }

      // Stopping dead after a run flings the anchor on ahead.
      const moving = fsp > 60 && this.alive(f);
      if (moving) {
        a.runTime = Math.min(FLING_MAX_S + 0.5, a.runTime + dt);
        a.runDir = Math.atan2(fvy, fvx);
      } else if (a.moving && a.runTime >= RUN_MIN_S) {
        const boost = FLING_BASE + FLING_PER_S * Math.min(FLING_MAX_S, a.runTime);
        a.vx += Math.cos(a.runDir) * boost;
        a.vy += Math.sin(a.runDir) * boost;
        a.runTime = 0;
      } else {
        a.runTime = Math.max(0, a.runTime - dt * 2);
      }
      a.moving = moving;

      // Drag: light while it swings clear of the floor, heavy once it is dragging.
      let sp = Math.hypot(a.vx, a.vy);
      if (sp > 0) {
        const decel = sp > LIFT_SPEED ? DRAG_AIR + sp * DRAG_AIR_K : DRAG_FLOOR;
        const next = Math.min(MAX_ANCHOR_SPEED, Math.max(0, sp - decel * dt));
        a.vx *= next / sp;
        a.vy *= next / sp;
        sp = next;
      }
      a.x += a.vx * dt;
      a.y += a.vy * dt;

      // The chain: inextensible. Anything moving outward faster than the diver is stopped by it —
      // which is how dragging, swinging and circling all happen.
      const rope = this.ropeL(owner);
      if (a.ropeLen !== rope) a.ropeLen = Math.max(rope, a.ropeLen - REEL_SPEED * dt);
      const dx = a.x - f.x, dy = a.y - f.y;
      const dist = Math.hypot(dx, dy);
      if (dist > a.ropeLen && dist > 0) {
        const nx = dx / dist, ny = dy / dist;
        a.x = f.x + nx * a.ropeLen;
        a.y = f.y + ny * a.ropeLen;
        const rel = (a.vx - fvx) * nx + (a.vy - fvy) * ny;
        if (rel > 0) {
          if (sp > LIFT_SPEED && rel > TUG_MIN_REL && this.simulates(owner)) {
            this.push(f, Math.atan2(ny, nx), Math.min(TUG_MAX, rel * TUG_K), 200);
          }
          a.vx -= nx * rel;
          a.vy -= ny * rel;
        }
      }

      // Walls.
      const b = this.api.bounds;
      if (a.x < b.left + 12 || a.x > b.right - 12) { a.vx *= -0.45; a.x = Phaser.Math.Clamp(a.x, b.left + 12, b.right - 12); }
      if (a.y < b.top + 12 || a.y > b.bottom - 12) { a.vy *= -0.45; a.y = Phaser.Math.Clamp(a.y, b.top + 12, b.bottom - 12); }

      sp = Math.hypot(a.vx, a.vy);
      const want = sp > 40 ? Math.atan2(a.vy, a.vx) : Math.atan2(a.y - f.y, a.x - f.x);
      a.ang += Phaser.Math.Angle.Wrap(want - a.ang) * Math.min(1, dt * (sp > 40 ? 10 : 4));

      this.anchorHits(owner, a, sp);
    }
  }

  /** What a swinging anchor slams into. */
  private anchorHits(owner: Owner, a: Anchor, sp: number): void {
    const now = this.now;
    if (sp >= MINE_TRIGGER_SPEED && this.simulates(owner)) {
      for (const m of [...this.mines]) {
        if (m.owner === owner && now - m.born >= MINE_ARM_MS && Math.hypot(m.x - a.x, m.y - a.y) <= ANCHOR_R + MINE_R) this.detonate(m);
      }
    }
    if (sp < HIT_SPEED) return;
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - a.x, t.y - a.y) > this.bodyR(t) + ANCHOR_R) continue;
      if (now < (this.hitCd.get(t) ?? 0)) continue;
      this.hitCd.set(t, now + HIT_CD_MS);
      const heavy = this.focus(owner, 'ballast');
      const dmg = Phaser.Math.Clamp(sp * HIT_DMG_K, HIT_DMG_MIN, HIT_DMG_MAX) * (heavy ? BALLAST_HIT : 1);
      this.hurt(owner, t, dmg, a.x, a.y);
      this.push(t, Math.atan2(a.vy, a.vx), 50 + sp * 0.12, 220);
      Sfx.playAt(sp > 380 ? 'anvil' : 'clang', a.x, { volume: 0.5, rate: 0.7 + Math.random() * 0.2 });
      this.api.scene.cameras.main.shake(90, Math.min(0.006, sp / 90000));
      a.vx *= heavy ? BALLAST_KEEP : 0.55;
      a.vy *= heavy ? BALLAST_KEEP : 0.55;
      this.fx.push({ owner, kind: 'rust', x: a.x, y: a.y, born: now, ms: 300, seed: Math.random() * TAU });
    }
  }

  // ── Click: Wild Current ────────────────────────────────────────────────────

  private resample(pts: Pt[]): Pt[] {
    if (pts.length < 2) return pts.slice();
    const out: Pt[] = [{ ...pts[0] }];
    let carry = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      let along = RESAMPLE - carry;
      while (along <= d) {
        const k = along / d;
        out.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
        along += RESAMPLE;
      }
      carry = d - (along - RESAMPLE);
    }
    const last = pts[pts.length - 1];
    if (Math.hypot(last.x - out[out.length - 1].x, last.y - out[out.length - 1].y) > 2) out.push({ ...last });
    return out;
  }

  private pathLength(pts: Pt[]): number {
    let l = 0;
    for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    return l;
  }

  private straightPath(owner: Owner, tx: number, ty: number): Pt[] {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const s = { x: f.x + Math.cos(ang) * 24, y: f.y + Math.sin(ang) * 24 };
    return [s, { x: s.x + Math.cos(ang) * CURRENT_DEFAULT_LEN, y: s.y + Math.sin(ang) * CURRENT_DEFAULT_LEN }];
  }

  doCurrent(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    let pts = s.pendingPath && s.pendingPath.length >= 2 ? s.pendingPath : this.straightPath(owner, tx, ty);
    s.pendingPath = null;
    pts = pts.map((p) => this.clamp(p.x, p.y, 8));
    const res = this.resample(pts);
    if (res.length < 2) return;
    this.waves.push({ owner, pts: res, head: 0, doneAt: 0, hit: new Set(), selfHit: false, anchorHit: false });
    this.flare(owner);
    this.avatar(owner)?.play('sweep', Math.atan2(res[1].y - res[0].y, res[1].x - res[0].x));
    this.sfx(owner, 'splash', res[0].x, 0.8, 0.5);
  }

  private tickWaves(dt: number): void {
    const now = this.now;
    for (const w of this.waves) {
      if (w.doneAt) continue;
      const prev = w.head;
      w.head = Math.min(w.pts.length - 1, w.head + (WAVE_SPEED * dt) / RESAMPLE);
      const i0 = Math.floor(prev), i1 = Math.floor(w.head);
      for (let i = i0; i <= i1; i++) this.waveAt(w, i);
      if (w.head >= w.pts.length - 1) w.doneAt = now;
    }
    this.waves = this.waves.filter((w) => !w.doneAt || now - w.doneAt < WAVE_FADE_MS);
  }

  private waveAt(w: Wave, i: number): void {
    const p = w.pts[i];
    const q = w.pts[Math.min(w.pts.length - 1, i + 1)];
    const o = w.pts[Math.max(0, i - 1)];
    const ang = Math.atan2(q.y - o.y, q.x - o.x);
    const s = this.side(w.owner);
    for (const t of this.targetsOf(w.owner)) {
      if (w.hit.has(t) || Math.hypot(t.x - p.x, t.y - p.y) > WAVE_W + this.bodyR(t)) continue;
      w.hit.add(t);
      this.hurt(w.owner, t, this.focus(w.owner, 'daisychain') ? DAISY_WAVE_DMG : WAVE_DMG, p.x, p.y);
      this.push(t, ang, WAVE_PUSH, 360);
      if (t === this.foeOf(w.owner) && this.simulates(w.owner)) {
        const slot = s.selected;
        const before = s.weaken[slot];
        s.weaken[slot] = Math.min(WEAKEN_MAX, before + WEAKEN_STEP);
        if (w.owner === 'player' && s.weaken[slot] !== before) this.send(`crx-wk:${slot}:${Math.round(s.weaken[slot] * 100)}`);
      }
    }
    const me = this.fighter(w.owner);
    if (!w.selfHit && me && Math.hypot(me.x - p.x, me.y - p.y) <= WAVE_W + this.bodyR(me)) {
      w.selfHit = true;
      this.push(me, ang, WAVE_SELF_PUSH, 300);
    }
    const a = s.anchor;
    if (!w.anchorHit && a.init && !a.planted && Math.hypot(a.x - p.x, a.y - p.y) <= WAVE_W + ANCHOR_R) {
      w.anchorHit = true;
      a.vx += Math.cos(ang) * WAVE_ANCHOR_KICK;
      a.vy += Math.sin(ang) * WAVE_ANCHOR_KICK;
    }
  }

  /** Writes `corrosionIncomingMult` on each Corrosion body: the weaken, inside its cast window. */
  private tickWeaken(): void {
    const now = this.now;
    const touched = new Set<Fighter>();
    for (const owner of BOTH) {
      if (!this.isCrs(owner)) continue;
      const f = this.fighter(owner);
      if (!f) continue;
      const s = this.side(owner);
      let mult = 1;
      for (const slot of SLOTS) {
        if (s.weaken[slot] > 0 && now - s.foeCastAt[slot] < WEAKEN_WINDOW_MS) mult = Math.min(mult, 1 - s.weaken[slot]);
      }
      f.corrosionIncomingMult = mult;
      this.weakened.add(f);
      touched.add(f);
    }
    for (const f of this.weakened) {
      if (touched.has(f)) continue;
      f.corrosionIncomingMult = 1;
      this.weakened.delete(f);
    }
  }

  // ── E: Rust ────────────────────────────────────────────────────────────────

  doRust(owner: Owner): void {
    const s = this.side(owner);
    const kind = s.pendingRust ?? s.lastPick;
    s.pendingRust = null;
    s.lastPick = kind;
    this.flare(owner);
    this.avatar(owner)?.play('raise');
    if (this.api.isInvasion && owner === 'player') {
      // Husks have no abilities to rust: the rust bites the husks round the cursor at once.
      const at = this.aimPoint(owner);
      for (const h of this.targetsOf(owner)) {
        if (Math.hypot(h.x - at.x, h.y - at.y) > INVASION_RUST_R) continue;
        this.fireRust(owner, h, kind, '');
        if (kind === 'drain') this.hurt(owner, h, Math.max(1, h.hp * DRAIN_FRAC), h.x, h.y);
      }
      return;
    }
    const until = this.now + this.rustMs(owner);
    s.rust[s.selected] = { kind, until };
    if (this.focus(owner, 'tetanus')) s.rust[SLOTS[(SLOTS.indexOf(s.selected) + 1) % SLOTS.length]] = { kind, until };
    const foe = this.foeOf(owner);
    if (foe) this.fx.push({ owner, kind: 'rust', x: foe.x, y: foe.y, born: this.now, ms: 500, seed: Math.random() * TAU });
  }

  private fireRust(owner: Owner, f: Fighter, kind: RustKind, abilityId: string): void {
    const now = this.now;
    this.fx.push({ owner, kind: 'rust', x: f.x, y: f.y, born: now, ms: 520, seed: Math.random() * TAU });
    const body = this.owns(f) && this.alive(f);
    switch (kind) {
      case 'destroy': {
        const r = splashOf(this.fighter(owner), DESTROY_R);
        this.blasts.push({ owner, x: f.x, y: f.y, r, born: now, seed: Math.random() * TAU });
        this.sfx(owner, 'geyser', f.x, 1.1, 0.5);
        if (this.simulates(owner)) {
          for (const t of this.targetsOf(owner)) {
            if (t === f || t === this.fighter(owner)) continue;
            if (Math.hypot(t.x - f.x, t.y - f.y) <= r + this.bodyR(t)) this.hurt(owner, t, DESTROY_DMG, f.x, f.y);
          }
          this.api.notifyAoe(f.x, f.y, r, owner, DESTROY_DMG);
          for (const m of [...this.mines]) {
            if (m.owner === owner && Math.hypot(m.x - f.x, m.y - f.y) <= r + MINE_R) this.detonate(m);
          }
        }
        // It washes the enemy's own shots away too.
        const group = this.api.projectiles;
        if (group) {
          for (const obj of group.getChildren()) {
            const p = obj as Projectile;
            if (!p.active || p.isHeal || this.victimOf(p) !== owner) continue;
            if (Math.hypot(p.x - f.x, p.y - f.y) > r) continue;
            p.setActive(false).setVisible(false);
            (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
          }
        }
        break;
      }
      case 'purify':
        if (body) stripBuffs(f);
        this.sfx(owner, 'status-debuff', f.x, 0.8, 0.45);
        break;
      case 'lockdown':
        if (body) this.stun(f, this.focus(owner, 'tetanus') ? TETANUS_LOCKDOWN_MS : LOCKDOWN_MS);
        this.sfx(owner, 'status-stun', f.x, 0.8, 0.5);
        break;
      case 'drain': {
        if (body) {
          const ult = f.element.abilities.find((a) => a.displayKey === 'Q');
          if (ult && f.ultCharge > 0) f.ultCharge = Math.max(0, f.ultCharge - f.ultCost(ult) * DRAIN_FRAC);
          if (f.shieldHp > 0) f.shieldHp *= 1 - DRAIN_FRAC;
        }
        this.sfx(owner, 'status-drain', f.x, 0.9, 0.45);
        break;
      }
      case 'breaker':
        if (body) for (const a of f.element.abilities) if (a.id !== abilityId) f.addCooldownDelay(a.id, BREAKER_MS);
        if (body && this.api.isInvasion) this.slowUntil.set(f, Math.max(this.slowUntil.get(f) ?? 0, now + 3000));
        this.sfx(owner, 'clang', f.x, 0.6, 0.45);
        break;
    }
  }

  // ── R: Misfire ─────────────────────────────────────────────────────────────

  doMisfire(owner: Owner): void {
    const now = this.now;
    this.flare(owner);
    this.avatar(owner)?.play('punch');
    if (this.api.isInvasion && owner === 'player') {
      const at = this.aimPoint(owner);
      for (const h of this.targetsOf(owner)) {
        if (Math.hypot(h.x - at.x, h.y - at.y) > INVASION_MISFIRE_R) continue;
        this.stun(h, INVASION_MISFIRE_STUN);
        this.hurt(owner, h, INVASION_MISFIRE_DMG, h.x, h.y);
        this.fx.push({ owner, kind: 'misfire', x: h.x, y: h.y, born: now, ms: 600, seed: Math.random() * TAU });
      }
      return;
    }
    const foe = this.foeOf(owner);
    if (!foe) return;
    this.fx.push({ owner, kind: 'misfire', x: foe.x, y: foe.y, born: now, ms: 700, seed: Math.random() * TAU });
    this.sfx(owner, 'error-popup', foe.x, 0.9, 0.5);
    // The body's own sim makes it fire (an online foe does it on its machine, from this replayed cast).
    if (!this.owns(foe)) return;
    const ab = this.abilityOn(foe, this.side(owner).selected);
    if (!ab) return;
    const ang = Math.random() * TAU;
    const p = this.clamp(foe.x + Math.cos(ang) * MISFIRE_AIM_DIST, foe.y + Math.sin(ang) * MISFIRE_AIM_DIST);
    const ctx = foe === this.api.player ? this.api.buildPlayerContext(p.x, p.y) : this.api.buildNpcContext(p.x, p.y);
    let fired = false;
    try { fired = foe.castAbility(ab.id, ctx); } catch (e) { console.error('Corrosion: misfire cast failed', e); }
    if (!fired) foe.restampCooldown(ab.id);
    foe.scaleStampedCooldown(ab.id, MISFIRE_CD_MULT);
  }

  // ── F: Minefield ───────────────────────────────────────────────────────────

  doMines(owner: Owner): void {
    this.flare(owner);
    this.avatar(owner)?.play('slam');
    this.sfx(owner, 'trap-set', this.fighter(owner).x, 0.8, 0.5);
    if (!this.simulates(owner)) return; // an online opponent's mines arrive by relay
    const avoid: Pt[] = this.targetsOf(owner).map((t) => ({ x: t.x, y: t.y }));
    const placed: Mine[] = [];
    const count = this.mineCount(owner);
    for (let i = 0; i < count; i++) {
      const spacing = [...this.mines, ...placed].map((m) => ({ x: m.x, y: m.y }));
      const p = this.randomSpot(50, avoid, MINE_SAFE_R, spacing, MINE_SPACING);
      placed.push(this.addMine(owner, this.mineSeq++, p.x, p.y));
    }
    if (owner === 'player') this.send(`crx-mn:${placed.map((m) => `${m.id},${Math.round(m.x)},${Math.round(m.y)}`).join(';')}`);
  }

  private addMine(owner: Owner, id: number, x: number, y: number): Mine {
    const m: Mine = { id, owner, x, y, born: this.now, until: this.now + MINE_LIFE_MS, seed: Math.random() * TAU };
    this.mines.push(m);
    const mine = this.mines.filter((o) => o.owner === owner);
    if (mine.length > (this.focus(owner, 'daisychain') ? DAISY_MAX : MINE_MAX)) this.mines.splice(this.mines.indexOf(mine[0]), 1);
    return m;
  }

  private detonate(m: Mine, relay = true): void {
    const i = this.mines.indexOf(m);
    if (i < 0) return;
    this.mines.splice(i, 1);
    const r = splashOf(this.fighter(m.owner), MINE_BLAST_R);
    this.blasts.push({ owner: m.owner, x: m.x, y: m.y, r, born: this.now, seed: m.seed });
    Sfx.playAt('explosion-medium', m.x, { volume: 0.55, rate: 0.85 });
    this.api.scene.cameras.main.shake(120, 0.005);
    if (this.simulates(m.owner)) {
      const dmg = m.chainAt ? DAISY_DMG : MINE_DMG;
      for (const t of this.targetsOf(m.owner)) {
        if (Math.hypot(t.x - m.x, t.y - m.y) > r + this.bodyR(t)) continue;
        this.hurt(m.owner, t, dmg, m.x, m.y);
        this.push(t, Math.atan2(t.y - m.y, t.x - m.x), 70, 260);
      }
      this.api.notifyAoe(m.x, m.y, r, m.owner, dmg);
      if (this.focus(m.owner, 'daisychain')) {
        for (const o of this.mines) {
          if (o.owner !== m.owner || o.chainAt || this.now - o.born < MINE_ARM_MS || Math.hypot(o.x - m.x, o.y - m.y) > DAISY_REACH) continue;
          o.chainAt = this.now + DAISY_FUSE_MS;
        }
      }
      if (relay && m.owner === 'player') this.send(`crx-mx:${m.id}`);
    }
  }

  private tickMines(): void {
    const now = this.now;
    this.mines = this.mines.filter((m) => now < m.until);
    for (const m of [...this.mines]) {
      if (!this.simulates(m.owner) || now - m.born < MINE_ARM_MS) continue;
      if (m.chainAt) {
        if (now >= m.chainAt) this.detonate(m);
        continue;
      }
      const touched = this.targetsOf(m.owner).some((t) => Math.hypot(t.x - m.x, t.y - m.y) <= MINE_R + this.bodyR(t));
      if (touched) { this.detonate(m); continue; }
      // Shots from the selected ability, just after it was used.
      if (now < this.side(m.owner).selWindowUntil) {
        const group = this.api.projectiles;
        if (!group) continue;
        for (const obj of group.getChildren()) {
          const p = obj as Projectile;
          if (!p.active || p.isHeal || this.victimOf(p) !== m.owner) continue;
          if (Math.hypot(p.x - m.x, p.y - m.y) <= MINE_R + 8) { this.detonate(m); break; }
        }
      }
    }
    this.blasts = this.blasts.filter((b) => now - b.born < BLAST_MS);
  }

  // ── Q: Mount ───────────────────────────────────────────────────────────────

  doMount(owner: Owner): void {
    const s = this.side(owner);
    if (s.whirl) return;
    const now = this.now;
    const b = this.api.bounds;
    const cx = b.centerX, cy = b.centerY;
    const victims: WhirlVictim[] = [];
    const add = (f: Fighter): void => {
      victims.push({ f, ang: Math.atan2(f.y - cy, f.x - cx), r: Math.hypot(f.x - cx, f.y - cy), phase: Math.random() * TAU });
    };
    if (this.api.isInvasion) {
      for (const h of this.targetsOf(owner)) if (Math.hypot(h.x - cx, h.y - cy) <= INVASION_WHIRL_PULL_R) add(h);
    } else {
      const foe = this.foeOf(owner);
      if (foe) add(foe);
    }
    s.whirl = { at: now, endAt: now + WHIRL_MS, cx, cy, victims, nextTick: now + WHIRL_TICK_MS };
    this.flare(owner);
    this.avatar(owner)?.play('slam');
    this.sfx(owner, 'geyser', cx, 0.5, 0.7);
    this.api.scene.cameras.main.shake(260, 0.006);
  }

  /** Whether `f` is being whirled round a whirlpool right now. */
  private whirled(f: Fighter): boolean {
    return BOTH.some((o) => !!this.side(o).whirl?.victims.some((v) => v.f === f));
  }

  private tickWhirls(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const w = s.whirl;
      if (!w) continue;
      const age = (now - w.at) / 1000;
      const omega = 2.4 + 1.6 * Math.sin(age * 1.9);
      for (const v of w.victims) {
        if (!this.alive(v.f)) continue;
        v.ang += omega * dt;
        const rT = 120 + 110 * (0.5 + 0.5 * Math.sin(age * 2.1 + v.phase));
        v.r += (rT - v.r) * Math.min(1, dt * 2.2);
        if (this.owns(v.f)) {
          const p = this.clamp(w.cx + Math.cos(v.ang) * v.r, w.cy + Math.sin(v.ang) * v.r, 30);
          v.f.setPosition(p.x, p.y);
          (v.f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
        }
      }
      // The mines drift round with it.
      for (const m of this.mines) {
        const d = Math.hypot(m.x - w.cx, m.y - w.cy);
        if (d > WHIRL_R + 120) continue;
        const ang = Math.atan2(m.y - w.cy, m.x - w.cx) + omega * 0.8 * dt;
        const r = d + (150 - d) * Math.min(1, dt * 0.6);
        const p = this.clamp(w.cx + Math.cos(ang) * r, w.cy + Math.sin(ang) * r, 30);
        m.x = p.x;
        m.y = p.y;
      }
      if (now >= w.nextTick) {
        w.nextTick += WHIRL_TICK_MS;
        for (const v of w.victims) this.hurt(owner, v.f, WHIRL_DMG, w.cx, w.cy, true);
      }
      if (now >= w.endAt) this.endWhirl(owner, w);
    }
  }

  private endWhirl(owner: Owner, w: Whirl): void {
    this.side(owner).whirl = null;
    const now = this.now;
    for (const v of w.victims) {
      if (!this.alive(v.f) || !this.owns(v.f) || v.f.unstoppable) continue;
      this.slowUntil.set(v.f, now + MOUNT_SLOW_MS);
      if (v.f === this.foeOf(owner)) this.spawnPlates(v.f);
    }
    this.sfx(owner, 'splash', w.cx, 0.6, 0.6);
  }

  /** Every ability flung across the arena as a plate (on the sim that owns the body). */
  private spawnPlates(f: Fighter): void {
    const now = this.now;
    const made: Plate[] = [];
    for (const a of f.element.abilities) {
      const p = this.randomSpot(50, [{ x: f.x, y: f.y }], PLATE_MIN_FROM, made.map((m) => ({ x: m.x, y: m.y })), 70);
      f.lockAbility(a.id, PLATE_MS);
      made.push(this.addPlate(f, a.id, a.displayKey, f.x, f.y, p.x, p.y, now));
    }
    if (this.online) this.api.broadcast(`crx-pl:${made.map((m) => `${m.abilityId},${Math.round(m.x)},${Math.round(m.y)}`).join(';')}`);
  }

  private addPlate(victim: Fighter, abilityId: string, key: string, fx: number, fy: number, x: number, y: number, born: number): Plate {
    const label = key === 'Click' ? 'CLICK' : key;
    const text = this.api.scene.add.text(x, y, label, {
      fontFamily: 'Arial Black, Arial', fontSize: label.length > 1 ? '9px' : '15px', color: '#2a2e32',
      stroke: '#c8ccd0', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(3.5);
    const plate: Plate = { victim, abilityId, label, fx, fy, x, y, born, until: born + PLATE_MS, seed: Math.random() * 10, text };
    this.plates.push(plate);
    return plate;
  }

  private removePlate(p: Plate): void {
    p.text?.destroy();
    p.text = null;
    const i = this.plates.indexOf(p);
    if (i >= 0) this.plates.splice(i, 1);
  }

  private tickPlates(): void {
    const now = this.now;
    for (const p of [...this.plates]) {
      if (now >= p.until || !p.victim.active) { this.removePlate(p); continue; }
      if (now - p.born < PLATE_FLY_MS || !this.owns(p.victim) || this.whirled(p.victim)) continue;
      if (Math.hypot(p.victim.x - p.x, p.victim.y - p.y) <= this.bodyR(p.victim) + PLATE_PICK_R) {
        p.victim.unlockAbility(p.abilityId);
        Sfx.playAt('clang', p.x, { volume: 0.45, rate: 1.3 });
        if (this.online) this.api.broadcast(`crx-pu:${p.abilityId}`);
        this.removePlate(p);
      }
    }
  }

  /** The Mount slow on every body this sim owns. */
  private tickSlows(): void {
    const now = this.now;
    for (const [f, until] of [...this.slowUntil]) {
      if (!f.active || now >= until) {
        f.corrosionSlowMult = 1;
        this.slowUntil.delete(f);
        this.slowed.delete(f);
        continue;
      }
      if (!this.owns(f)) continue;
      f.corrosionSlowMult = f.unstoppable ? 1 : MOUNT_SLOW;
      this.slowed.add(f);
    }
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const [f, fn] of this.listeners) f.off('cast', fn);
    this.listeners.clear();
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (f && this.sides[owner].armorOwed) f.unstoppable = false;
    }
    for (const f of [...this.slowed, ...this.slowUntil.keys()]) f.corrosionSlowMult = 1;
    for (const f of this.weakened) f.corrosionIncomingMult = 1;
    for (const p of this.plates) p.text?.destroy();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.waves = [];
    this.mines = [];
    this.blasts = [];
    this.plates = [];
    this.pushes = [];
    this.fx = [];
    this.hitCd.clear();
    this.stunUntil.clear();
    this.slowUntil.clear();
    this.slowed.clear();
    this.weakened.clear();
    this.mineSeq = 1;
    this.drawing = null;
    this.prevLeft = false;
    this.barLatch = false;
    this.wheelOpenAt = -1;
    this.wheelHover = -1;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.anchorGfx, this.airGfx, this.hudGfx]) g?.destroy();
    this.groundGfx = this.anchorGfx = this.airGfx = this.hudGfx = null;
    for (const t of [...this.barTexts, ...this.wheelTexts]) t.destroy();
    this.barTexts = [];
    this.wheelTexts = [];
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.anchorGfx) this.anchorGfx = scene.add.graphics().setDepth(5.6);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.4);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(22).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new CorrosionAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isCrs('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isCrs('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isCrs('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isCrs('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { const g = f as Fighter | null; av.update(delta, g?.x ?? 0, g?.y ?? 0, 0); continue; }
      const p = this.aimPoint(owner);
      av.setFacing(Math.atan2(p.y - f.y, p.x - f.x));
      av.setMastered(false);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  private idle(): boolean {
    if (this.isCrs('player') || this.isCrs('npc')) return false;
    if (this.playerAvatar || this.npcAvatar || this.listeners.size) return false;
    if (this.waves.length || this.mines.length || this.blasts.length || this.plates.length || this.fx.length) return false;
    if (this.slowUntil.size || this.weakened.size || BOTH.some((o) => this.side(o).armorOwed)) return false;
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
    this.syncListeners();
    this.tickArmor();
    this.tickWhirls(dt);
    this.tickAnchors(dt);
    this.tickWaves(dt);
    this.tickMines();
    this.tickPlates();
    this.tickPushes();
    this.tickSlows();
    this.tickWeaken();
    this.holdStunned();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    for (const [f, until] of [...this.stunUntil]) if (now >= until || !f.active) this.stunUntil.delete(f);
    this.draw();
    this.updateAvatars(delta);
  }

  /** Locked-down bodies this machine owns stand still. */
  private holdStunned(): void {
    const now = this.now;
    for (const [f, until] of this.stunUntil) {
      if (!f.active || !this.owns(f) || f.unstoppable || now >= until) continue;
      (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const ag = this.anchorGfx!;
    const fg = this.airGfx!;
    const hg = this.hudGfx!;
    gg.clear(); ag.clear(); fg.clear(); hg.clear();
    const now = this.now;
    const t = this.t;

    for (const owner of BOTH) {
      const w = this.side(owner).whirl;
      if (!w) continue;
      const k = Math.min(1, (now - w.at) / 500, (w.endAt - now) / 600);
      drawWhirlpool(gg, this.col(owner), w.cx, w.cy, WHIRL_R, t, Math.max(0, k));
    }
    for (const m of this.mines) {
      const arm = Math.min(1, (now - m.born) / MINE_ARM_MS);
      const fade = Math.min(1, (m.until - now) / 800);
      drawMine(gg, this.col(m.owner), m.x, m.y, t, m.seed, arm, fade);
    }
    for (const p of this.plates) {
      const k = Math.min(1, (now - p.born) / PLATE_FLY_MS);
      const e = Phaser.Math.Easing.Cubic.Out(k);
      const x = p.fx + (p.x - p.fx) * e;
      const y = p.fy + (p.y - p.fy) * e;
      const fly = Math.sin(k * Math.PI);
      drawPlate(gg, this.col(p.victim === this.api.player ? 'npc' : 'player'), x, y, t, p.seed, fly);
      p.text?.setPosition(x, y - fly * 18).setAlpha(Math.min(1, (p.until - now) / 600));
    }
    for (const w of this.waves) {
      const fade = w.doneAt ? Math.max(0, 1 - (now - w.doneAt) / WAVE_FADE_MS) : 1;
      drawCurrentWave(gg, this.col(w.owner), w.pts, w.head, WAVE_W * 0.7, t, fade);
    }

    for (const owner of BOTH) {
      if (!this.isCrs(owner)) continue;
      const a = this.side(owner).anchor;
      const f = this.fighter(owner);
      if (!a.init || !f) continue;
      const col = this.col(owner);
      const sp = Math.hypot(a.vx, a.vy);
      const ringX = a.x - Math.cos(a.ang) * 26, ringY = a.y - Math.sin(a.ang) * 26;
      const dist = Math.hypot(ringX - f.x, ringY - f.y);
      const slack = Math.max(0, Math.min(1, 1 - dist / Math.max(this.ropeL(owner), a.ropeLen)));
      drawChain(ag, col, f.x, f.y + 6, ringX, ringY, a.planted ? 0.2 : slack, t);
      drawAnchor(ag, col, a.x, a.y, a.ang, Math.min(1, sp / 420), t, a.planted ? 1 : 0, a.planted ? 1.25 : 1);
    }

    for (const b of this.blasts) drawBlast(fg, this.col(b.owner), b.x, b.y, b.r, (now - b.born) / BLAST_MS, b.seed);
    for (const e of this.fx) {
      const k = (now - e.born) / e.ms;
      if (e.kind === 'rust') drawRustBurst(fg, this.col(e.owner), e.x, e.y, k, e.seed);
      else {
        // A puff of black smoke and sparks: the ability went off wrong.
        for (let i = 0; i < 8; i++) {
          const a = e.seed + i * 0.8;
          const d = 8 + k * 30;
          fg.fillStyle(i % 2 ? CR.ironDark : CR.rustLit, 0.8 * (1 - k));
          fg.fillCircle(e.x + Math.cos(a) * d, e.y - 10 + Math.sin(a) * d - k * 16, (i % 2 ? 6 : 2) * (1 - k * 0.5));
        }
      }
    }
    if (this.drawing) drawCurrentGuide(fg, this.pcol, this.drawing, t);
    this.drawWheel(fg);
    this.drawBar(hg);
  }

  private barRects(): Array<{ slot: Slot; x: number; y: number }> {
    const cx = this.api.width / 2;
    const y = this.api.stripTop() + BAR_H / 2;
    const total = SLOTS.length * BAR_W + (SLOTS.length - 1) * BAR_GAP;
    return SLOTS.map((slot, i) => ({ slot, x: cx - total / 2 + BAR_W / 2 + i * (BAR_W + BAR_GAP), y }));
  }

  private barShown(): boolean { return this.isCrs('player') && !this.api.isInvasion; }

  private drawBar(hg: Phaser.GameObjects.Graphics): void {
    if (!this.barShown()) {
      for (const tx of this.barTexts) tx.destroy();
      this.barTexts = [];
      return;
    }
    const s = this.side('player');
    const foe = this.api.npc;
    const now = this.now;
    const rects = this.barRects();
    // The rusted rail they hang on.
    const first = rects[0], last = rects[rects.length - 1];
    hg.fillStyle(CR.rustDark, 0.9);
    hg.fillRect(first.x - BAR_W / 2 - 8, first.y - 3, last.x - first.x + BAR_W + 16, 6);
    while (this.barTexts.length < rects.length) {
      this.barTexts.push(this.api.scene.add.text(0, 0, '', {
        fontFamily: 'Arial', fontSize: '10px', color: '#f4ead8', stroke: '#2a1408', strokeThickness: 3, align: 'center',
      }).setOrigin(0.5).setDepth(23).setScrollFactor(0));
    }
    rects.forEach((r, i) => {
      const rust = s.rust[r.slot];
      const live = rust && now < rust.until ? rust : null;
      drawBarPlate(hg, this.pcol, r.x, r.y, BAR_W, BAR_H, s.selected === r.slot, live ? (live.until - now) / this.rustMs('player') : 0, this.t);
      const ab = foe ? this.abilityOn(foe, r.slot) : null;
      const name = ab ? (ab.name.length > 15 ? `${ab.name.slice(0, 14)}…` : ab.name) : '—';
      const tags: string[] = [];
      if (live) tags.push(RUST_LABEL[live.kind]);
      if (s.weaken[r.slot] > 0) tags.push(`-${Math.round(s.weaken[r.slot] * 100)}%`);
      const txt = `${SLOT_KEY[r.slot]} · ${name}${tags.length ? `\n${tags.join(' ')}` : ''}`;
      const tx = this.barTexts[i];
      if (tx.text !== txt) tx.setText(txt);
      tx.setPosition(r.x, r.y);
    });
  }

  private drawWheel(g: Phaser.GameObjects.Graphics): void {
    const open = this.wheelOpenAt >= 0 && this.isCrs('player');
    if (!open) {
      for (const tx of this.wheelTexts) tx.destroy();
      this.wheelTexts = [];
      return;
    }
    const p = this.api.player;
    const k = Math.min(1, (this.now - this.wheelOpenAt) / 140);
    drawRustWheel(g, this.pcol, p.x, p.y, RUSTS.length, this.wheelHover, this.t, k);
    while (this.wheelTexts.length < RUSTS.length) {
      this.wheelTexts.push(this.api.scene.add.text(0, 0, RUST_LABEL[RUSTS[this.wheelTexts.length]], {
        fontFamily: 'Arial', fontSize: '11px', color: '#f4ead8', stroke: '#2a1408', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(22.5));
    }
    RUSTS.forEach((_, i) => {
      const a = -Math.PI / 2 + i * (TAU / RUSTS.length);
      this.wheelTexts[i].setPosition(p.x + Math.cos(a) * 66 * k, p.y + Math.sin(a) * 66 * k)
        .setAlpha(k).setScale(i === this.wheelHover ? 1.15 : 1);
    });
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isCrs('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const now = this.now;
    const s = this.side('player');

    // E held: the rust wheel.
    if (eKey.isDown) {
      if (this.wheelOpenAt < 0) { this.wheelOpenAt = now; this.wheelHover = -1; this.drawing = null; }
      const dx = mouseX - p.x, dy = mouseY - p.y;
      if (Math.hypot(dx, dy) < 28) this.wheelHover = -1;
      else {
        const a = ((Math.atan2(dy, dx) + Math.PI / 2) % TAU + TAU) % TAU;
        this.wheelHover = Math.round(a / (TAU / RUSTS.length)) % RUSTS.length;
      }
    } else if (this.wheelOpenAt >= 0) {
      const held = now - this.wheelOpenAt;
      const hover = this.wheelHover;
      this.wheelOpenAt = -1;
      this.wheelHover = -1;
      if (hover >= 0 || held < RUST_TAP_MS) {
        if (p.getCooldownRatio(CORROSION_ID.rust) >= 1) {
          const kind = hover >= 0 ? RUSTS[hover] : s.lastPick;
          s.pendingRust = kind;
          this.send(`crx-pk:${kind}`);
          p.castAbility(CORROSION_ID.rust, ctx());
        } else Sfx.play('ui-denied', { volume: 0.3 });
      }
    }

    // The bar and the current share the left button.
    const left = pointer.leftButtonDown();
    const pressed = left && !this.prevLeft;
    const released = !left && this.prevLeft;
    this.prevLeft = left;
    if (this.wheelOpenAt < 0) {
      if (pressed) {
        // The bar is a scroll-free HUD in logical space: pointer.x/y are canvas pixels (2× supersampled), so use world minus scroll.
        const cam = this.api.scene.cameras.main;
        const sx = pointer.worldX - cam.scrollX, sy = pointer.worldY - cam.scrollY;
        const hit = this.barShown() ? this.barRects().find((r) => Math.abs(sx - r.x) <= BAR_W / 2 && Math.abs(sy - r.y) <= BAR_H / 2) : undefined;
        if (hit) { this.select('player', hit.slot); this.barLatch = true; }
        else if (p.getCooldownRatio(CORROSION_ID.current) >= 1) this.drawing = [{ x: mouseX, y: mouseY }];
      }
      if (left && this.drawing) {
        const lastPt = this.drawing[this.drawing.length - 1];
        if (Math.hypot(mouseX - lastPt.x, mouseY - lastPt.y) >= 10 && this.pathLength(this.drawing) < CURRENT_MAX_LEN) {
          this.drawing.push({ x: mouseX, y: mouseY });
        }
      }
      if (released) {
        if (this.drawing && !this.barLatch) {
          let path = this.drawing;
          if (this.pathLength(path) < CURRENT_MIN_LEN) path = this.straightPath('player', mouseX, mouseY);
          if (path.length > 24) path = path.filter((_, i) => i % Math.ceil(path.length / 24) === 0 || i === path.length - 1);
          s.pendingPath = path;
          this.send(`crx-path:${path.map((q) => `${Math.round(q.x)},${Math.round(q.y)}`).join(';')}`);
          p.castAbility(CORROSION_ID.current, ctx());
        }
        this.drawing = null;
        this.barLatch = false;
      }
    }

    if (just(rKey)) p.castAbility(CORROSION_ID.misfire, ctx());
    if (just(fKey)) p.castAbility(CORROSION_ID.mines, ctx());
    if (just(qKey) && !s.whirl) p.castAbility(CORROSION_ID.mount, ctx());
  }

  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  private speedMult(who: Owner): number {
    const f = this.fighter(who);
    if (!this.alive(f)) return 1;
    let m = f.corrosionSlowMult;
    if (this.isCrs(who)) m *= ANCHOR_SLOW;
    return m;
  }

  /** Whirled or locked down: the player's WASD is gone. */
  isPlayerControlLost(): boolean {
    const p = this.api.player;
    if (!p || p.unstoppable && !this.whirled(p)) return false;
    if (this.whirled(p)) return true;
    return this.now < (this.stunUntil.get(p) ?? 0) && Date.now() < p.stunnedUntil;
  }

  playerVelocity(): { vx: number; vy: number } | null {
    return this.isPlayerControlLost() ? { vx: 0, vy: 0 } : null;
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    return !!n && this.owns(n) && this.whirled(n);
  }

  /** A bot whose abilities are lying about as plates goes and picks them up. */
  npcObjective(): KitObjective | null {
    const n = this.api.npc;
    if (!n || !this.owns(n) || this.api.isInvasion) return null;
    const mine = this.plates.filter((p) => p.victim === n && this.now - p.born >= PLATE_FLY_MS);
    if (!mine.length) return null;
    let best = mine[0];
    for (const p of mine) if (Math.hypot(p.x - n.x, p.y - n.y) < Math.hypot(best.x - n.x, best.y - n.y)) best = p;
    return { x: best.x, y: best.y };
  }

  getBarRatio(abilityId: string, time: number): number | null {
    if (abilityId !== CORROSION_ID.mount || !this.isCrs('player')) return null;
    const w = this.side('player').whirl;
    return w ? Math.max(0, w.endAt - time) / WHIRL_MS : null;
  }

  /** Online pseudo-casts: anything `crx-`. They describe the sender's Corrosion — our `npc` side — or, for plates, the sender's own body. */
  replayNet(id: string): boolean {
    if (!id.startsWith('crx-')) return false;
    const [head, ...rest] = id.split(':');
    const s = this.side('npc');
    const pts = (str: string): Pt[] => str.split(';').map((r) => r.split(',').map(Number)).filter((v) => v.length >= 2 && v.every(Number.isFinite)).map(([x, y]) => ({ x, y }));
    switch (head) {
      case 'crx-sel':
        if (SLOTS.includes(rest[0] as Slot)) s.selected = rest[0] as Slot;
        break;
      case 'crx-pk':
        if (RUSTS.includes(rest[0] as RustKind)) s.pendingRust = rest[0] as RustKind;
        break;
      case 'crx-path': {
        const p = pts(rest.join(':'));
        if (p.length >= 2) s.pendingPath = p;
        break;
      }
      case 'crx-wk':
        if (SLOTS.includes(rest[0] as Slot)) s.weaken[rest[0] as Slot] = Math.min(WEAKEN_MAX, (Number(rest[1]) || 0) / 100);
        break;
      case 'crx-mn':
        for (const rec of (rest[0] ?? '').split(';')) {
          const v = rec.split(',').map(Number);
          if (v.length < 3 || !v.every(Number.isFinite) || this.mines.some((m) => m.owner === 'npc' && m.id === v[0])) continue;
          this.addMine('npc', v[0], v[1], v[2]);
        }
        break;
      case 'crx-mx': {
        const m = this.mines.find((o) => o.owner === 'npc' && o.id === Number(rest[0]));
        if (m) this.detonate(m, false);
        break;
      }
      case 'crx-pl': {
        const victim = this.api.npc;
        if (!victim) break;
        for (const rec of (rest[0] ?? '').split(';')) {
          const [abId, x, y] = rec.split(',');
          const ab = victim.element.abilities.find((a) => a.id === abId);
          if (!ab || !Number.isFinite(Number(x))) continue;
          this.addPlate(victim, abId, ab.displayKey, victim.x, victim.y, Number(x), Number(y), this.now);
        }
        break;
      }
      case 'crx-pu': {
        const p = this.plates.find((o) => o.victim === this.api.npc && o.abilityId === rest[0]);
        if (p) this.removePlate(p);
        break;
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Rust → Misfire: once the selected ability carries Lockdown (or Destroy with mines round the
  //     target), Misfire makes the target fire it — a forced stun / a forced mine blast
  //     (`npcMisfireWorth`).
  //   Minefield → Destroy: with mines near the target the bot rusts Destroy, so their own casts
  //     set the mines off (`npcRustPick`).
  //   Minefield → Mount: the whirlpool drags the mines round with the victim — the bot lays mines
  //     before it spends Mount (`npcMountReady`).
  //   Wild Current → anchor: the current is drawn from behind the anchor through the target, so the
  //     anchor is kicked into them (`npcCurrentPath`).
  //   Anchored fling: closing in at a run and stopping short flings the anchor at the target.
  //   Rusted Bar: the bot selects whichever of the target's abilities it has seen most.

  /** The slot the bot wants on its bar: the target's most-used ability (E until it has seen any). Side-effect free. */
  npcBestSlot(): Slot {
    const s = this.side('npc');
    let best: Slot = s.selected;
    for (const slot of SLOTS) if (s.castCounts[slot] > s.castCounts[best]) best = slot;
    return best;
  }

  /** Own mines within `r` of a point. Side-effect free. */
  npcMinesNear(x: number, y: number, r: number): number {
    return this.mines.filter((m) => m.owner === 'npc' && Math.hypot(m.x - x, m.y - y) <= r).length;
  }

  /** Which rust the bot would put on the selected ability now. Side-effect free. */
  npcRustPick(target: Fighter): RustKind {
    const s = this.side('npc');
    if (this.npcMinesNear(target.x, target.y, 220) >= 1) return 'destroy';
    if (target.shieldHp > 0 || target.shieldCharges > 0) return 'purify';
    if (s.selected === 'q') return 'drain';
    return Math.random() < 0.7 ? 'lockdown' : 'breaker';
  }

  /** Whether a Misfire now would trigger something good. Side-effect free. */
  npcMisfireWorth(target: Fighter): boolean {
    const s = this.side('npc');
    const r = s.rust[s.selected];
    if (!r || this.now >= r.until) return false;
    if (r.kind === 'lockdown') return true;
    if (r.kind === 'destroy') return this.npcMinesNear(target.x, target.y, DESTROY_R + 30) >= 1;
    return r.kind === 'drain' ? target.ultCharge > 0 : true;
  }

  /** Mount is worth it now: mines out to be dragged round, or no mines coming soon. Side-effect free. */
  npcMountReady(self: Fighter): boolean {
    const mine = this.mines.filter((m) => m.owner === 'npc').length;
    return mine >= 3 || self.getCooldownRatio(CORROSION_ID.mines) < 0.5;
  }

  /** A current that runs from behind the anchor through the target (or straight at it). Side-effect free. */
  npcCurrentPath(target: Fighter): Pt[] {
    const self = this.api.npc;
    const a = this.side('npc').anchor;
    const fromAnchor = a.init && !a.planted && Math.hypot(target.x - a.x, target.y - a.y) < 360;
    const sx = fromAnchor ? a.x : self.x, sy = fromAnchor ? a.y : self.y;
    const ang = Math.atan2(target.y - sy, target.x - sx);
    const start = { x: sx - Math.cos(ang) * 30, y: sy - Math.sin(ang) * 30 };
    const end = { x: target.x + Math.cos(ang) * 70, y: target.y + Math.sin(ang) * 70 };
    return [start, { x: (start.x + end.x) / 2 + Math.sin(ang) * 12, y: (start.y + end.y) / 2 - Math.cos(ang) * 12 }, end];
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const self = b.self;
    const tgt = b.target;
    const s = this.side('npc');
    this.select('npc', this.npcBestSlot());

    if (!b.skipSpecials) {
      // Minefield → Mount.
      if (!s.whirl && this.npcMountReady(self) && b.dist < 520) {
        const c = cast(CORROSION_ID.mount);
        if (c) return c;
      }
      // Rust → Misfire.
      if (this.npcMisfireWorth(tgt) && b.dist < 600) {
        const c = cast(CORROSION_ID.misfire);
        if (c) return c;
      }
      // Rust the selected ability when it carries none (or it is running out).
      if (this.focus('npc', 'tetanus') && self.getCooldownRatio(CORROSION_ID.rust) >= 1) {
        // Tetanus: rust fires off the bar too, so fill the slots that have none.
        const bare = SLOTS.find((k) => (s.rust[k]?.until ?? 0) <= this.now);
        if (bare) this.select('npc', bare);
      }
      const r = s.rust[s.selected];
      if ((!r || r.until - this.now < 4000) && self.getCooldownRatio(CORROSION_ID.rust) >= 1) {
        s.pendingRust = this.npcRustPick(tgt);
        const c = cast(CORROSION_ID.rust);
        if (c) return c;
        s.pendingRust = null;
      }
      // Minefield.
      if (b.dist < 520 && this.mines.filter((m) => m.owner === 'npc').length < (this.focus('npc', 'daisychain') ? 12 : 6)) {
        const c = cast(CORROSION_ID.mines);
        if (c) return c;
      }
    }

    // Wild Current → anchor.
    if (b.dist < 420 && self.getCooldownRatio(CORROSION_ID.current) >= 1) {
      s.pendingPath = this.npcCurrentPath(tgt);
      const c = cast(CORROSION_ID.current, tgt.x, tgt.y);
      if (c) return c;
      s.pendingPath = null;
    }

    // Anchored fling: run in, stop short.
    if (b.dist > 150) b.moveToward(tgt.x, tgt.y, 120);
    else if (b.dist < 115) b.stop();
    return null;
  }
}
