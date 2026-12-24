import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { CastContext } from '../Ability';
import { Sfx } from '../../audio';
import { ArmGesture, BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import {
  FEAR, FearAvatar, FearColorFn, FearFx,
  beatShape, drawBeam, drawBeamTelegraph, drawCage, drawCanisterScream, drawCreepGhost, drawGooDrip, drawHeart, drawHeartHud,
  drawMaskScare, drawPanicBlur, drawPanicCanister, drawPanicHeart, drawPanicMarker, drawVignette,
} from './FearVisuals';
import { HauntHost, HauntMode, HauntRoom } from './FearHaunt';
import { HauntKind, drawFlicker } from './FearHauntVisuals';
import type { KitArenaApi, KitBot, KitModule } from './KitModule';

type Owner = 'player' | 'npc';
type Body = Phaser.Physics.Arcade.Body;
interface Pt { x: number; y: number }
const BOTH: Owner[] = ['player', 'npc'];

/** Fear keeps Silence's element id — saves, recipes, courts and campaign tables all know it by that name. */
export const FEAR_ELEMENT_ID = 'silence';

export const FEAR_ID = {
  scare: 'fear-scare',
  creep: 'fear-creep',
  cage: 'fear-cage',
  panic: 'fear-panic',
  haunt: 'fear-haunt',
} as const;
const FEAR_ABILITY_IDS = new Set<string>(Object.values(FEAR_ID));
const HAUNT_KINDS = new Set<string>(['longlegs', 'sprinter', 'skitter', 'twins', 'lightsout']);

// ── Fear (passive) ───────────────────────────────────────────────────────
const FEAR_MAX = 100;
/** A Fear hit on a body at 100 fear deals this much more (scaled linearly below that). */
const AMP_MAX = 0.5;
/** What that hit spends: this share of the fear they had, plus the flat amount. */
const SPEND_FRAC = 0.35;
const SPEND_FLAT = 5;
const DECAY_DELAY_MS = 2500;
const DECAY_PER_S = 5;
const BPM_CALM = 62;
const BPM_PER_FEAR = 1.3;
/** Near the Fear user a frightened body slows: up to this much at full fear, inside `SLOW_NEAR`. */
const SLOW_MAX = 0.45;
const SLOW_NEAR = 70;
const SLOW_FAR = 360;
/** At full fear, within this range, they bolt from the Fear user. */
const FLEE_AT = 99;
const FLEE_R = 320;
const FLEE_MS = 1000;
const FLEE_SPEED = 290;
const FLEE_CD = 3500;

// ── Jumpscare (click) ────────────────────────────────────────────────────
const WIND_MS = 600;
const BEAM_MS = 280;
const BEAM_LEN = 620;
const BEAM_W = 20;
const SCARE_DMG = 24;
const SCARE_FEAR = 22;

// ── Creep (E) ────────────────────────────────────────────────────────────
const CREEP_MS = 3000;
const CREEP_SPEED = 1.45;
/** The instant shot stays primed this long after the creep ends. */
const PRIMED_AFTER_MS = 4000;
const UNCLOAK_FEAR = 55;
const UNCLOAK_R = 320;
/** An uncloak this frightening also throws the mask in their face. */
const UNCLOAK_SCARE = 20;
const SCARE_SHOW_MS = 520;

// ── Claustrophobia (R) ───────────────────────────────────────────────────
// Focuses
/** Stalker: hiding is the attack; a beam cast in the open is slow. */
const STALKER_CREEP_MS = 5000;
const STALKER_FEAR = 80;
const STALKER_WIND_MS = 900;
const STALKER_CAGE_MS = 3500;
/** Warden: a bigger cage that holds longer and frightens faster. */
const WARDEN_CAGE_MS = 7000;
const WARDEN_CAGE_R0 = 160;
const WARDEN_FEAR_PER_S = 14;
const WARDEN_SCARE_DMG = 17;
/** Night Shift: a longer haunting by things that hit harder. */
const NIGHT_HAUNT_MS = 22000;
const NIGHT_DMG = 1.4;
const NIGHT_PANIC_MS = 4000;

const CAGE_RANGE = 420;
const CAGE_MS = 5000;
const CAGE_R0 = 130;
const CAGE_R1 = 44;
const CAGE_DROP_MS = 180;
const CAGE_FEAR_PER_S = 6;

// ── Panic Attack (F) ─────────────────────────────────────────────────────
const PANIC_RANGE = 460;
const PANIC_FLY_MS = 620;
const PANIC_FUSE_MS = 1000;
const PANIC_R = 115;
const PANIC_DMG = 10;
const PANIC_FEAR = 15;
const PANIC_MS = 6000;
const PANIC_CAST_DMG = 12;
const PANIC_CAST_FEAR = 15;
const PANIC_HITBOX = 1.2;

const FEAR_RELAY_MS = 150;
const DRIP_MS = 3500;
const VISION_R = 85;

// ── State ────────────────────────────────────────────────────────────────

/** The jumpscare: cast at `ang` from (x, y), fires at `fireAt`, burns until `endAt`. */
interface Scare { x: number; y: number; ang: number; start: number; fireAt: number; endAt: number; fired: boolean; seed: number }

interface Cage { x: number; y: number; start: number; ms: number; r0: number; inside: Map<Fighter, boolean> }

interface Grenade { fromX: number; fromY: number; x: number; y: number; thrownAt: number; landAt: number; boomAt: number; landed: boolean; spin: number }

interface Side {
  scare: Scare | null;
  creepUntil: number;
  primedUntil: number;
  cage: Cage | null;
  grenades: Grenade[];
  haunt: HauntRoom | null;
  drips: Array<{ x: number; y: number; born: number; seed: number; r: number }>;
  dripAt: number;
  lastX: number; lastY: number;
  relayAt: number;
  relayed: number;
  alphaOwned: boolean;
  forced: boolean;
}

function makeSide(): Side {
  return {
    scare: null, creepUntil: 0, primedUntil: 0, cage: null, grenades: [], haunt: null,
    drips: [], dripAt: 0, lastX: 0, lastY: 0, relayAt: 0, relayed: -1, alphaOwned: false, forced: false,
  };
}

/** What Fear has done to one body. */
interface Victim {
  by: Owner;
  fear: number;
  gainAt: number;
  panicUntil: number;
  fleeUntil: number;
  fleeCdAt: number;
  /** 0..1 through the current heartbeat. */
  phase: number;
  seed: number;
}

// ── Arena API ────────────────────────────────────────────────────────────

/** Fear's adapter: the shared one, plus the movement lock it shares with Friction. */
export interface FearArenaApi extends KitArenaApi {
  /** While in the future, WASD is blocked and whatever velocity the kit set stands. */
  setPlayerYankUntil(t: number): void;
}

// ── FearKit ──────────────────────────────────────────────────────────────

/**
 * Fear — a black shadow that drips goo, behind a cracked white mask.
 *
 * **Fear** (passive): every Fear hit leaves fear in them (0–100). A frightened body takes more from
 * Fear's hits — up to +50% — and each such hit spends some of the fear. The closer they are to the
 * Fear user the slower a frightened body moves, and at full fear they bolt.
 *
 * - **Jumpscare** (click) — stand still; after a beat a purple beam screams out of the mask's mouth
 *   along the line it was cast on (not where you aim by then). Big hit, slow cooldown.
 * - **Creep** (E) — 3s invisible and fast; the next Jumpscare fires at once. Any cast ends it;
 *   uncloaking near an enemy frightens them, far more the closer you are.
 * - **Claustrophobia** (R) — the shrinking rusty cage. Fear builds slowly inside.
 * - **Panic Attack** (F) — a screaming canister lobbed to the cursor bursts in red lightning a second
 *   after it lands. For 6s the panicked take damage and fear for every non-click ability they use,
 *   their heart shows — swollen to a hitbox 20% bigger — and their screen blurs at the edges.
 * - **Haunt** (Q) — a night shift in the middle of the fight: doors, a vent, switches to shoot, and
 *   five things coming through them (see `FearHaunt`).
 *
 * Each side has its own state. Online the owner's sim decides every hit; what the other machine
 * cannot derive travels as `fear-*` pseudo-casts (see `applyNet`). Haunt is played on the victim's
 * machine, which tells the owner what got in and what it did (`fear-hs/hd/he/hh`).
 */
export class FearKit implements KitModule {
  readonly id = FEAR_ELEMENT_ID;
  private api: FearArenaApi;
  private readonly pcol: FearColorFn;
  private readonly ncol: FearColorFn;
  private readonly pfx: FearFx;
  private readonly nfx: FearFx;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private roomGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private screenGfx: Phaser.GameObjects.Graphics | null = null;
  private darkRect: Phaser.GameObjects.Rectangle | null = null;
  private darkHoles: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private victims = new Map<Fighter, Victim>();
  private slowed = new Set<Fighter>();
  private sized = new Set<Fighter>();
  private wired = new WeakSet<Fighter>();
  private scareShow: { start: number; by: Owner } | null = null;
  private npcYankUntil = 0;
  private barMode = '';
  private vizT = 0;
  private readonly host: HauntHost;

  constructor(api: FearArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
    this.pfx = new FearFx(api.scene, this.pcol);
    this.nfx = new FearFx(api.scene, this.ncol);
    const kit = this;
    this.host = {
      get now() { return kit.now; },
      get bounds() { return kit.api.bounds; },
      hurt: (room, dmg, fear) => this.hauntHurt(room, dmg, fear),
      sfx: (name, x, rate = 1, volume = 0.6) => Sfx.playAt(name, x, { rate, volume }),
      tell: (id) => { if (this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id); },
      bodyR: (f) => this.bodyR(f),
    };
  }

  // ── Small helpers ──────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private fx(owner: Owner): FearFx { return owner === 'player' ? this.pfx : this.nfx; }
  private col(owner: Owner): FearColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private bodyR(f: Fighter): number { return (f.body as Body | null)?.radius || 20; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private dist(ax: number, ay: number, bx: number, by: number): number { return Math.hypot(ax - bx, ay - by); }
  private mirrorX(x: number): number { return this.api.width - x; }

  private focus(owner: Owner, name: 'stalker' | 'warden' | 'nightshift'): boolean {
    return this.api.hasFocus(owner, `silence-${name}`);
  }
  private windMs(owner: Owner): number { return this.focus(owner, 'stalker') ? STALKER_WIND_MS : WIND_MS; }
  private creepMs(owner: Owner): number { return this.focus(owner, 'stalker') ? STALKER_CREEP_MS : CREEP_MS; }
  private panicMs(owner: Owner): number { return this.focus(owner, 'nightshift') ? NIGHT_PANIC_MS : PANIC_MS; }

  private isFear(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === FEAR_ELEMENT_ID : this.api.npcElementId === FEAR_ELEMENT_ID;
  }

  /**
   * Whether this sim decides what this side's kit does. An online opponent (or a co-op ally in the
   * npc slot of an Invasion) is simulated on its own machine: here it is drawn, nothing more.
   */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private nearestTarget(owner: Owner, x?: number, y?: number): Fighter | null {
    const f = this.fighter(owner);
    const ox = x ?? f.x;
    const oy = y ?? f.y;
    let best: Fighter | null = null;
    let bestD = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = this.dist(ox, oy, t.x, t.y);
      if (d < bestD) { bestD = d; best = t; }
    }
    return best;
  }

  private allFighters(): Fighter[] {
    const out: Fighter[] = [];
    for (const f of [this.api.player, this.api.npc, ...this.api.enemies]) {
      if (f && !out.includes(f)) out.push(f);
    }
    return out;
  }

  /** The online opponent's body here: a replica whose kit runs on the other machine. */
  private isRemote(t: Fighter): boolean { return this.api.isOnline && t === this.api.npc; }

  /** Something the other machine has to be told (we are the owner, and there is another machine). */
  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.7): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private gesture(owner: Owner, g: ArmGesture, ang?: number): void {
    this.avatar(owner)?.play(g, ang);
  }

  /**
   * Every Fear hit goes through here — and only on the sim that decides it. A `strike` is one of
   * Fear's own blows: it lands harder on a frightened body and spends the fear. `dread` is the
   * phobia itself (Haunt's things, panic jolts): it neither spends nor is amplified.
   */
  private hit(owner: Owner, t: Fighter, base: number, kind: 'strike' | 'dread'): void {
    if (!this.simulates(owner) || base <= 0 || !this.alive(t)) return;
    let dmg = base;
    const v = this.victims.get(t);
    if (kind === 'strike' && v && v.fear >= 1) {
      dmg *= 1 + (AMP_MAX * v.fear) / FEAR_MAX;
      const spent = Math.min(v.fear, v.fear * SPEND_FRAC + SPEND_FLAT);
      v.fear -= spent;
      this.fx(owner).fearCrack(t.x, t.y - this.bodyR(t) - 14, spent);
    }
    const f = this.fighter(owner);
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: f, sourceX: f.x, sourceY: f.y });
  }

  /**
   * Take a body's legs for a moment and move it ourselves. Never on a replica: its position is
   * somebody else's stream. A husk has no hook for this, so it is simply held still.
   */
  private drive(f: Fighter, vx: number, vy: number, ms: number): void {
    if (f.netGhost) return;
    const body = f.body as Body | null;
    if (!body) return;
    if (f === this.api.player) this.api.setPlayerYankUntil(this.now + ms);
    else if (f === this.api.npc) {
      this.npcYankUntil = Math.max(this.npcYankUntil, this.now + ms);
      // ArenaScene scales the bot's velocity by its speed mult after us: undo it, so a flight is a flight.
      const m = this.api.speedMultOf(f);
      if (m > 0.05) { vx /= m; vy /= m; }
    } else { f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms); return; }
    body.setVelocity(vx, vy);
  }

  private clampToArena(x: number, y: number, m = 30): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + m, b.right - m), y: Phaser.Math.Clamp(y, b.top + m, b.bottom - m) };
  }

  private within(f: Fighter, tx: number, ty: number, range: number): Pt {
    const d = this.dist(f.x, f.y, tx, ty);
    if (d <= range) return this.clampToArena(tx, ty);
    return this.clampToArena(f.x + ((tx - f.x) / d) * range, f.y + ((ty - f.y) / d) * range);
  }

  private segDist(ax: number, ay: number, bx: number, by: number, px: number, py: number): number {
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy || 1;
    const u = Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
    return Math.hypot(ax + dx * u - px, ay + dy * u - py);
  }

  // ── Fear ───────────────────────────────────────────────────────────────

  private victim(t: Fighter, by: Owner): Victim {
    let v = this.victims.get(t);
    if (!v) {
      v = { by, fear: 0, gainAt: 0, panicUntil: 0, fleeUntil: 0, fleeCdAt: 0, phase: Math.random(), seed: 1 + Math.floor(Math.random() * 9973) };
      this.victims.set(t, v);
    }
    v.by = by;
    return v;
  }

  /** How afraid `t` is, 0–100. */
  fearOf(t: Fighter): number { return this.victims.get(t)?.fear ?? 0; }

  private addFear(owner: Owner, t: Fighter, amount: number): void {
    if (!this.simulates(owner) || !this.alive(t) || amount <= 0) return;
    const v = this.victim(t, owner);
    v.fear = Math.min(FEAR_MAX, v.fear + amount);
    v.gainAt = this.now;
  }

  private isPanicking(t: Fighter): boolean { return this.now < (this.victims.get(t)?.panicUntil ?? 0); }

  /** Fear ebbs, hearts beat, the frightened slow near the Fear user and bolt at the top. */
  private updateVictims(delta: number): void {
    const dt = delta / 1000;
    const now = this.now;
    for (const f of this.slowed) f.fearSlowMult = 1;
    this.slowed.clear();
    for (const [t, v] of this.victims) {
      if (!this.alive(t)) { this.unsize(t); this.victims.delete(t); continue; }
      const bpm = BPM_CALM + v.fear * BPM_PER_FEAR;
      v.phase += (dt * bpm) / 60;
      if (v.phase >= 1) {
        v.phase -= 1;
        if (t === this.api.player && this.isFear('npc') && v.fear >= 30) Sfx.play('heartbeat', { volume: 0.12 + (0.3 * v.fear) / FEAR_MAX });
      }
      if (now >= v.panicUntil) this.unsize(t);
      if (!this.simulates(v.by)) continue;
      if (now - v.gainAt > DECAY_DELAY_MS) v.fear = Math.max(0, v.fear - DECAY_PER_S * dt);
      const src = this.fighter(v.by);
      if (!this.isFear(v.by) || !this.alive(src) || v.fear < 1) continue;
      const d = this.dist(src.x, src.y, t.x, t.y);
      const prox = Phaser.Math.Clamp(1 - (d - SLOW_NEAR) / (SLOW_FAR - SLOW_NEAR), 0, 1);
      const slow = 1 - SLOW_MAX * (v.fear / FEAR_MAX) * prox;
      if (slow < 0.999) { t.fearSlowMult = slow; this.slowed.add(t); }
      if (v.fear >= FLEE_AT && now >= v.fleeCdAt && d <= FLEE_R) this.bolt(v.by, t, v, src.x, src.y);
    }
  }

  /** Full fear, too close: they run straight away from the Fear user, out of control. */
  private bolt(owner: Owner, t: Fighter, v: Victim, sx: number, sy: number): void {
    v.fleeCdAt = this.now + FLEE_CD;
    v.fleeUntil = this.now + FLEE_MS;
    const ang = Math.atan2(t.y - sy, t.x - sx);
    this.fx(owner).bolting(t.x, t.y, ang);
    this.sfx(owner, 'fear-scream', t.x, 1.2, 0.45);
    if (this.isRemote(t)) { this.relay(owner, `fear-fl:${Math.round(sx)}:${Math.round(sy)}`); return; }
    this.drive(t, Math.cos(ang) * FLEE_SPEED, Math.sin(ang) * FLEE_SPEED, FLEE_MS);
  }

  /** How afraid the opponent is, for the machine whose screen their heart is on. */
  private relayFear(): void {
    const s = this.sides.player;
    if (!this.api.isOnline || this.api.isInvasion || !this.isFear('player') || this.now < s.relayAt) return;
    const lvl = Math.round(this.fearOf(this.api.npc));
    if (lvl === s.relayed) return;
    s.relayed = lvl;
    s.relayAt = this.now + FEAR_RELAY_MS;
    this.api.broadcast(`fear-lv:${lvl}`);
  }

  // ── Jumpscare ──────────────────────────────────────────────────────────

  /** Click: stand still, then the beam — along the line cast now. Straight out of a Creep it fires at once. */
  doScare(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    if (s.scare) return;
    const now = this.now;
    const instant = now < s.primedUntil;
    s.primedUntil = 0;
    this.uncloak(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const fireAt = instant ? now : now + this.windMs(owner);
    s.scare = {
      x: f.x + Math.cos(ang) * 12, y: f.y + 6 + Math.sin(ang) * 8, ang, start: now, fireAt, endAt: fireAt + BEAM_MS,
      fired: false, seed: Math.random() * 100,
    };
    this.hold(f, fireAt + BEAM_MS - now);
    f.facingAngle = ang;
    if (!instant) this.sfx(owner, 'beam-charge', f.x, 1.3, 0.5);
  }

  /** Forced to stand still: the whole wind-up and the beam. */
  private hold(f: Fighter, ms: number): void {
    if (f.netGhost || ms <= 0) return;
    this.drive(f, 0, 0, ms);
  }

  private updateScare(owner: Owner): void {
    const s = this.side(owner);
    const c = s.scare;
    if (!c) return;
    const f = this.fighter(owner);
    const now = this.now;
    if (!f.netGhost && now < c.endAt) (f.body as Body | null)?.setVelocity(0, 0);
    if (!c.fired && now >= c.fireAt) this.fireBeam(owner, c);
    if (now >= c.endAt) s.scare = null;
  }

  private fireBeam(owner: Owner, c: Scare): void {
    c.fired = true;
    const f = this.fighter(owner);
    // It fires from wherever the mask is now, along the line it was cast on.
    if (this.alive(f)) { c.x = f.x + Math.cos(c.ang) * 12; c.y = f.y + 6 + Math.sin(c.ang) * 8; }
    this.gesture(owner, 'clap', c.ang);
    this.sfx(owner, 'fear-jumpscare', c.x, 1, 0.75);
    this.sfx(owner, 'beam-fire', c.x, 0.8, 0.55);
    if (!this.simulates(owner)) return;
    const ex = c.x + Math.cos(c.ang) * BEAM_LEN;
    const ey = c.y + Math.sin(c.ang) * BEAM_LEN;
    for (const t of this.targetsOf(owner)) {
      if (this.segDist(c.x, c.y, ex, ey, t.x, t.y) > this.bodyR(t) + BEAM_W / 2) continue;
      this.hit(owner, t, this.focus(owner, 'warden') ? WARDEN_SCARE_DMG : SCARE_DMG, 'strike');
      this.addFear(owner, t, SCARE_FEAR);
      this.fx(owner).beamHit(t.x, t.y, c.ang);
    }
  }

  // ── Creep ──────────────────────────────────────────────────────────────

  doCreep(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    const now = this.now;
    s.creepUntil = now + this.creepMs(owner);
    s.primedUntil = now + this.creepMs(owner) + PRIMED_AFTER_MS;
    this.gesture(owner, 'flex');
    this.fx(owner).uncloak(f.x, f.y, 0);
    this.sfx(owner, 'fear-breath', f.x, 1.2, 0.5);
  }

  isCreeping(owner: Owner): boolean { return this.isFear(owner) && this.now < this.side(owner).creepUntil; }

  /** Out of hiding: everyone near takes fright — far more the closer they are. */
  private uncloak(owner: Owner): void {
    const s = this.side(owner);
    if (this.now >= s.creepUntil) return;
    s.creepUntil = 0;
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    let best = 0;
    const fright = this.focus(owner, 'stalker') ? STALKER_FEAR : UNCLOAK_FEAR;
    for (const t of this.targetsOf(owner)) {
      const d = this.dist(f.x, f.y, t.x, t.y);
      if (d >= UNCLOAK_R) continue;
      const gain = fright * Math.pow(1 - d / UNCLOAK_R, 1.3);
      best = Math.max(best, gain);
      if (!this.simulates(owner)) continue;
      this.addFear(owner, t, gain);
      if (gain < UNCLOAK_SCARE) continue;
      if (t === this.api.player) this.scareShow = { start: this.now, by: owner };
      else if (this.isRemote(t)) this.relay(owner, 'fear-js');
    }
    this.fx(owner).uncloak(f.x, f.y, best / fright);
    this.sfx(owner, best >= UNCLOAK_SCARE ? 'fear-jumpscare' : 'whoosh', f.x, best >= UNCLOAK_SCARE ? 1.25 : 0.7, 0.55);
  }

  /** Invisible while creeping: the sprite, the bar, the rig. Its own player still sees a ripple. */
  private applyCloak(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!f) return;
    const on = this.isCreeping(owner) && this.alive(f);
    const hide = on && owner === 'npc';
    if (hide !== s.forced) {
      s.forced = hide;
      f.forceInvisible = hide;
      if (f.active) { f.setAlpha(hide ? 0 : 1); if (f.hp > 0) f.setHealthBarVisible(!hide); }
    }
    const faint = on && owner === 'player';
    if (faint) { f.setAlpha(0.3); s.alphaOwned = true; } else if (s.alphaOwned) { s.alphaOwned = false; if (f.active) f.setAlpha(1); }
  }

  // ── Claustrophobia ─────────────────────────────────────────────────────

  doCage(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    this.uncloak(owner);
    const p = this.within(f, tx, ty, CAGE_RANGE);
    const ms = this.focus(owner, 'warden') ? WARDEN_CAGE_MS : this.focus(owner, 'stalker') ? STALKER_CAGE_MS : CAGE_MS;
    const r0 = this.focus(owner, 'warden') ? WARDEN_CAGE_R0 : CAGE_R0;
    this.side(owner).cage = { x: p.x, y: p.y, start: this.now, ms, r0, inside: new Map() };
    this.gesture(owner, 'slam', Math.atan2(p.y - f.y, p.x - f.x));
    this.api.scene.time.delayedCall(CAGE_DROP_MS, () => {
      this.fx(owner).cageSlam(p.x, p.y, r0);
      this.sfx(owner, 'clang', p.x, 0.6, 0.8);
    });
  }

  private cageR(c: Cage): number {
    const k = Phaser.Math.Clamp((this.now - c.start) / c.ms, 0, 1);
    return c.r0 + (CAGE_R1 - c.r0) * k;
  }

  private updateCage(owner: Owner, delta: number): void {
    const s = this.side(owner);
    const c = s.cage;
    if (!c) return;
    if (this.now - c.start >= c.ms) { s.cage = null; return; }
    const r = this.cageR(c);
    const targets = this.targetsOf(owner);
    const perS = this.focus(owner, 'warden') ? WARDEN_FEAR_PER_S : CAGE_FEAR_PER_S;
    for (const f of this.allFighters()) {
      if (!this.alive(f)) continue;
      let inside = c.inside.get(f);
      if (inside === undefined) { inside = Math.abs(f.x - c.x) < r && Math.abs(f.y - c.y) < r; c.inside.set(f, inside); }
      this.keepToCage(f, c, r, inside);
      if (inside && targets.includes(f)) this.addFear(owner, f, (perS * delta) / 1000);
    }
  }

  /** The bars (a square, `r` half its side): whoever is inside stays in, whoever is out stays out. */
  private keepToCage(f: Fighter, c: Cage, r: number, inside: boolean): void {
    if (f.netGhost) return;
    const body = f.body as Body | null;
    const br = this.bodyR(f) * 0.7;
    const dx = f.x - c.x;
    const dy = f.y - c.y;
    let nx = f.x;
    let ny = f.y;
    let hitX = false;
    let hitY = false;
    if (inside) {
      const lim = Math.max(4, r - br);
      if (Math.abs(dx) > lim) { nx = c.x + Math.sign(dx) * lim; hitX = true; }
      if (Math.abs(dy) > lim) { ny = c.y + Math.sign(dy) * lim; hitY = true; }
    } else {
      const lim = r + br;
      if (Math.abs(dx) >= lim || Math.abs(dy) >= lim) return;
      if (lim - Math.abs(dx) < lim - Math.abs(dy)) { nx = c.x + (dx >= 0 ? 1 : -1) * lim; hitX = true; }
      else { ny = c.y + (dy >= 0 ? 1 : -1) * lim; hitY = true; }
    }
    if (!hitX && !hitY) return;
    if (!body) { f.setPosition(nx, ny); return; }
    const vx = body.velocity.x;
    const vy = body.velocity.y;
    const sx = Math.sign(nx - c.x) || 1;
    const sy = Math.sign(ny - c.y) || 1;
    const keepVx = hitX ? (inside ? (vx * sx > 0 ? 0 : vx) : (vx * sx < 0 ? 0 : vx)) : vx;
    const keepVy = hitY ? (inside ? (vy * sy > 0 ? 0 : vy) : (vy * sy < 0 ? 0 : vy)) : vy;
    body.reset(nx, ny);
    body.setVelocity(keepVx, keepVy);
  }

  // ── Panic Attack ───────────────────────────────────────────────────────

  doPanic(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    this.uncloak(owner);
    const p = this.within(f, tx, ty, PANIC_RANGE);
    const now = this.now;
    this.side(owner).grenades.push({
      fromX: f.x, fromY: f.y, x: p.x, y: p.y, thrownAt: now, landAt: now + PANIC_FLY_MS, boomAt: now + PANIC_FLY_MS + PANIC_FUSE_MS,
      landed: false, spin: Math.random() * Math.PI * 2,
    });
    this.gesture(owner, 'punch', Math.atan2(p.y - f.y, p.x - f.x));
    this.sfx(owner, 'whoosh', f.x, 0.9, 0.5);
  }

  private updateGrenades(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    for (const g of s.grenades) {
      if (!g.landed && now >= g.landAt) {
        g.landed = true;
        this.sfx(owner, 'clang', g.x, 1.6, 0.4);
        this.sfx(owner, 'fear-scream', g.x, 0.85, 0.75);
      }
      if (now >= g.boomAt) this.burst(owner, g);
    }
    s.grenades = s.grenades.filter((g) => now < g.boomAt);
  }

  private burst(owner: Owner, g: Grenade): void {
    const r = splashOf(this.fighter(owner), PANIC_R);
    this.fx(owner).redLightning(g.x, g.y, r);
    this.sfx(owner, 'thunder', g.x, 1.3, 0.7);
    this.sfx(owner, 'zap', g.x, 0.7, 0.6);
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (this.dist(g.x, g.y, t.x, t.y) > r + this.bodyR(t) * 0.5) continue;
      this.hit(owner, t, PANIC_DMG, 'strike');
      this.addFear(owner, t, PANIC_FEAR);
      this.panic(owner, t);
    }
  }

  private panic(owner: Owner, t: Fighter): void {
    const v = this.victim(t, owner);
    v.panicUntil = this.now + this.panicMs(owner);
    this.size(t);
    if (this.isRemote(t)) this.relay(owner, `fear-pa:${this.panicMs(owner)}`);
  }

  /** The heart swells the hitbox. Only on a body whose hits this sim decides — or that is drawn swollen here. */
  private size(t: Fighter): void {
    if (this.sized.has(t)) return;
    this.sized.add(t);
    t.fearHitboxMult = PANIC_HITBOX;
    if (t.active) t.applySizeMult();
  }

  private unsize(t: Fighter): void {
    if (!this.sized.delete(t)) return;
    t.fearHitboxMult = 1;
    if (t.active) t.applySizeMult();
  }

  /** Every cast of every body passes here (`Fighter` 'cast'): panic punishes, Haunt reads the aim. */
  private onCast(f: Fighter, id: string): void {
    const v = this.victims.get(f);
    if (v && this.isPanicking(f) && this.simulates(v.by)) {
      const ab = f.element?.abilities.find((a) => a.id === id);
      if (ab && ab.displayKey !== 'Click') {
        this.hit(v.by, f, PANIC_CAST_DMG, 'dread');
        this.addFear(v.by, f, PANIC_CAST_FEAR);
        this.fx(v.by).panicJolt(f.x, f.y, this.bodyR(f));
        this.sfx(v.by, 'zap', f.x, 1.4, 0.55);
      }
    }
    if (f === this.api.player) {
      const ptr = this.api.pointer;
      for (const o of BOTH) {
        const room = this.side(o).haunt;
        if (room?.mode === 'me') room.strike(ptr.worldX, ptr.worldY, 26);
      }
    }
  }

  private wire(): void {
    for (const f of this.allFighters()) {
      if (this.wired.has(f)) continue;
      this.wired.add(f);
      f.on('cast', (id: string) => this.onCast(f, id));
    }
  }

  // ── Haunt ──────────────────────────────────────────────────────────────

  doHaunt(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    this.uncloak(owner);
    this.gesture(owner, 'raise');
    this.sfx(owner, 'fear-breath', f.x, 0.8, 0.8);
    const t = this.nearestTarget(owner);
    if (!t) return;
    let mode: HauntMode;
    if (t === this.api.player) mode = 'me';
    else if (this.isRemote(t)) mode = 'view';
    else mode = 'sim';
    const skill = t === this.api.npc ? this.api.npcLevel : -1;
    this.side(owner).haunt = new HauntRoom(this.host, owner, t, mode, skill, mode === 'view',
      this.focus(owner, 'nightshift') ? NIGHT_HAUNT_MS : undefined);
    this.addFear(owner, t, 10);
  }

  private hauntDmg(owner: Owner, dmg: number): number { return dmg * (this.focus(owner, 'nightshift') ? NIGHT_DMG : 1); }

  private hauntHurt(room: HauntRoom, dmg: number, fear: number): void {
    if (room.mode === 'view') return;
    if (room.mode === 'me' && !this.simulates(room.by)) {
      // The Fear's machine decides damage: tell it.
      if (this.api.isOnline && !this.api.isInvasion) this.api.broadcast(`fear-hh:${Math.round(dmg)}:${Math.round(fear * 10) / 10}`);
      return;
    }
    if (dmg > 0) this.hit(room.by, room.victim, this.hauntDmg(room.by, dmg), 'dread');
    this.addFear(room.by, room.victim, fear);
  }

  private updateHaunt(owner: Owner, delta: number): void {
    const s = this.side(owner);
    const room = s.haunt;
    if (!room) return;
    if (room.over || !this.alive(room.victim)) { s.haunt = null; return; }
    room.update(delta);
    if (room.mode !== 'me') return;
    // The victim's own shots, wherever they fly through a switch.
    for (const o of this.api.projectiles.getChildren() as unknown as Projectile[]) {
      if (o.active && o.isFromPlayer) room.strike(o.x, o.y, 6);
    }
  }

  /** A blast anywhere: the victim's own flip switches under it. */
  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner): void {
    if (attacker !== 'player') return;
    for (const o of BOTH) {
      const room = this.side(o).haunt;
      if (room?.mode === 'me') room.strike(x, y, radius);
    }
  }

  /** The room this screen plays or shows for the local player. */
  private myRoom(): HauntRoom | null {
    for (const o of BOTH) {
      const r = this.side(o).haunt;
      if (r?.mode === 'me') return r;
    }
    return null;
  }

  // ── Online ─────────────────────────────────────────────────────────────

  replayNet(id: string): boolean {
    if (!id.startsWith('fear-') || FEAR_ABILITY_IDS.has(id)) return false;
    this.applyNet(id);
    return true;
  }

  private applyNet(id: string): void {
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const me = this.api.player;
    const flip = (i: number): number => (i === 2 ? 2 : 1 - i);
    const kind = (i: number): HauntKind | null => (HAUNT_KINDS.has(parts[i]) ? parts[i] as HauntKind : null);
    const watched = this.sides.player.haunt?.mode === 'view' ? this.sides.player.haunt : null;
    switch (parts[0]) {
      // ── Owner → victim ──
      case 'fear-lv':
        if (this.alive(me)) this.victim(me, 'npc').fear = Phaser.Math.Clamp(n(1), 0, FEAR_MAX);
        break;
      case 'fear-js':
        if (this.alive(me)) this.scareShow = { start: this.now, by: 'npc' };
        break;
      case 'fear-pa':
        if (this.alive(me)) this.victim(me, 'npc').panicUntil = this.now + Phaser.Math.Clamp(n(1), 0, PANIC_MS);
        break;
      case 'fear-fl': {
        if (!this.alive(me)) break;
        const sx = this.mirrorX(n(1));
        const v = this.victim(me, 'npc');
        v.fleeUntil = this.now + FLEE_MS;
        const ang = Math.atan2(me.y - n(2), me.x - sx);
        this.drive(me, Math.cos(ang) * FLEE_SPEED, Math.sin(ang) * FLEE_SPEED, FLEE_MS);
        this.fx('npc').bolting(me.x, me.y, ang);
        break;
      }
      // ── Victim → owner (Haunt is played on the victim's machine) ──
      case 'fear-hd':
        watched?.viewShut(flip(n(1)));
        break;
      case 'fear-hs': {
        const k = kind(1);
        if (watched && k) watched.viewComing(k, flip(n(2)), flip(n(3)), Phaser.Math.Clamp(n(4), 0, 8000));
        break;
      }
      case 'fear-he': {
        const k = kind(1);
        if (watched && k) watched.viewEnter(k, flip(n(2)));
        break;
      }
      case 'fear-hh': {
        const t = this.api.npc;
        if (!this.sides.player.haunt || !this.alive(t)) break;
        const dmg = Phaser.Math.Clamp(n(1), 0, 30);
        if (dmg > 0) this.hit('player', t, this.hauntDmg('player', dmg), 'dread');
        this.addFear('player', t, Phaser.Math.Clamp(n(2), 0, 30));
        break;
      }
    }
  }

  // ── Input ──────────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (this.api.elementId !== FEAR_ELEMENT_ID) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    if (pointer.leftButtonDown() && !this.sides.player.scare) p.castAbility(FEAR_ID.scare, ctx());
    if (just(eKey)) p.castAbility(FEAR_ID.creep, ctx());
    if (just(rKey)) p.castAbility(FEAR_ID.cage, ctx());
    if (just(fKey)) p.castAbility(FEAR_ID.panic, ctx());
    if (just(qKey)) p.castAbility(FEAR_ID.haunt, ctx());
  }

  // ── What ArenaScene asks ───────────────────────────────────────────────

  locksNpc(time: number): boolean { return time < this.npcYankUntil; }

  /** Bolting at full fear, or standing still for your own jumpscare. */
  isPlayerControlLost(): boolean {
    if (this.now < (this.victims.get(this.api.player)?.fleeUntil ?? 0)) return true;
    return this.isFear('player') && !!this.sides.player.scare;
  }

  getPlayerSpeedMult(): number {
    let m = this.api.player?.fearSlowMult ?? 1;
    if (this.isCreeping('player')) m *= CREEP_SPEED;
    return m;
  }

  getNpcSpeedMult(): number {
    const n = this.api.npc;
    if (!n) return 1;
    let m = this.api.isInvasion ? 1 : n.fearSlowMult;
    if (this.isCreeping('npc')) m *= CREEP_SPEED;
    return m;
  }

  /** A bot cannot find a creeping Fear, nor anything in a Lights-Out blackout. */
  npcBlinded(): boolean {
    if (this.api.isInvasion) return false;
    if (this.isCreeping('player')) return true;
    const room = this.sides.player.haunt;
    return !!room && room.mode === 'sim' && room.victim === this.api.npc && room.blackout;
  }

  /** The other machine draws a creeping Fear as gone (OnlineKit's `inv`). */
  isPlayerHidden(): boolean { return this.isCreeping('player'); }

  getBarRatio(abilityId: string): number | null {
    if (!FEAR_ABILITY_IDS.has(abilityId) || !this.isFear('player')) return null;
    const s = this.sides.player;
    const now = this.now;
    if (abilityId === FEAR_ID.scare && s.scare && !s.scare.fired) return Phaser.Math.Clamp((now - s.scare.start) / (s.scare.fireAt - s.scare.start || 1), 0, 1);
    if (abilityId === FEAR_ID.creep && now < s.creepUntil) return Phaser.Math.Clamp((s.creepUntil - now) / this.creepMs('player'), 0, 1);
    return null;
  }

  /** The click card says when the next Jumpscare is instant. */
  private relabelBars(): void {
    const s = this.sides.player;
    const mode = !this.isFear('player') ? '' : this.now < s.primedUntil ? 'instant' : 'scare';
    if (mode === this.barMode) return;
    this.barMode = mode;
    const p = this.api.player;
    const base = p.element.abilities.find((a) => a.id === FEAR_ID.scare);
    if (!base) return;
    for (const bar of this.api.abilityBars) {
      if (bar.abilityId !== FEAR_ID.scare) continue;
      bar.lbl?.setText(`${base.displayKey}  ${mode === 'instant' ? 'Jumpscare — instant' : base.name}`);
      bar.desc?.setText(mode === 'instant' ? 'Out of the creep: the beam fires the moment you click.' : base.description);
    }
  }

  /** Code's Force Quit and the like: the jumpscare's wind-up is a charge. */
  cancelCharges(f: Fighter): string[] {
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (this.fighter(owner) !== f || !s.scare || s.scare.fired) continue;
      s.scare = null;
      if (owner === 'npc') this.npcYankUntil = 0;
      return ['Jumpscare'];
    }
    return [];
  }

  // ── Bot ────────────────────────────────────────────────────────────────
  //
  // The kit's reads of what each key would do right now. All side-effect free.

  /** Creep → Jumpscare: still hidden and close enough that the uncloak terrifies them and the beam lands at once. */
  npcFearAmbushReady(t: Fighter): boolean {
    const n = this.api.npc;
    return this.isCreeping('npc') && this.dist(n.x, n.y, t.x, t.y) < 150;
  }

  /** Claustrophobia → Jumpscare: they are shut in our cage, so they cannot step out of the beam's lane. */
  npcFearCagedTarget(t: Fighter): Pt | null {
    const c = this.sides.npc.cage;
    if (!c || !c.inside.get(t) || this.cageR(c) > 100) return null;
    const n = this.api.npc;
    return this.dist(n.x, n.y, t.x, t.y) < BEAM_LEN * 0.9 ? { x: t.x, y: t.y } : null;
  }

  /** Panic → Jumpscare: their heart is out and their hitbox swollen. */
  npcFearPanicTarget(t: Fighter): boolean {
    const n = this.api.npc;
    return this.isPanicking(t) && this.dist(n.x, n.y, t.x, t.y) < BEAM_LEN * 0.85;
  }

  bot(b: KitBot): string | null {
    const s = this.sides.npc;
    const t = b.target;
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    if (s.scare) return null;

    // Creep → Jumpscare: walk up hidden, uncloak in their face, and the primed beam spends that fear at once.
    if (this.isCreeping('npc')) {
      b.moveToward(t.x, t.y, 70);
      if (this.npcFearAmbushReady(t)) return cast(FEAR_ID.scare, t.x, t.y);
      return null;
    }
    if (this.now < s.primedUntil && b.dist < BEAM_LEN * 0.8) { const c = cast(FEAR_ID.scare, t.x, t.y); if (c) return c; }

    // Claustrophobia → Jumpscare, and Panic → Jumpscare: shots they cannot dodge.
    const caged = this.npcFearCagedTarget(t);
    if (caged) { const c = cast(FEAR_ID.scare, caged.x, caged.y); if (c) return c; }
    if (this.npcFearPanicTarget(t)) { const c = cast(FEAR_ID.scare, t.x, t.y); if (c) return c; }

    if (!b.skipSpecials) {
      // Fear → Haunt: frightened, or hurt enough, to be worth a whole night shift.
      if (this.fearOf(t) >= (this.focus('npc', 'nightshift') ? 15 : 40) || t.hp < t.maxHp * 0.5) { const c = cast(FEAR_ID.haunt); if (c) return c; }
      // Stalker → Creep before anything that would give it away.
      if (this.focus('npc', 'stalker') && b.dist > 120 && b.dist < 620) { const c = cast(FEAR_ID.creep); if (c) return c; }
      if (b.dist < CAGE_RANGE * 0.95) { const c = cast(FEAR_ID.cage, t.x, t.y); if (c) return c; }
      if (b.dist < PANIC_RANGE * 0.85) { const c = cast(FEAR_ID.panic, t.x, t.y); if (c) return c; }
      // Creep in from range when the beam is ready to follow it.
      if (b.dist > 200 && b.dist < 560 && b.self.getCooldownRatio(FEAR_ID.scare) >= 1) { const c = cast(FEAR_ID.creep); if (c) return c; }
    }

    // The passive: stay close, where their fear slows them most.
    if (b.dist > 260) b.moveToward(t.x, t.y, 200);
    if (b.dist < BEAM_LEN * 0.85) {
      // Lead the target: the beam goes where it was cast, a beat later.
      const v = (t.body as Body | null)?.velocity;
      const lead = (this.windMs('npc') / 1000) * 0.6;
      return cast(FEAR_ID.scare, b.aimX + (v?.x ?? 0) * lead, b.aimY + (v?.y ?? 0) * lead);
    }
    return null;
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────

  reset(): void {
    // `reset()` runs before the new fighters exist: plain fields only on whatever is still here.
    for (const owner of BOTH) {
      const s = this.sides[owner];
      const f = this.fighter(owner) as Fighter | undefined;
      if (f) {
        if (s.forced) { f.forceInvisible = false; if (f.active) { f.setAlpha(1); if (f.hp > 0) f.setHealthBarVisible(true); } }
        if (s.alphaOwned && f.active) f.setAlpha(1);
      }
    }
    for (const f of this.slowed) f.fearSlowMult = 1;
    for (const f of this.sized) { f.fearHitboxMult = 1; if (f.active) f.applySizeMult(); }
    this.slowed.clear();
    this.sized.clear();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.victims.clear();
    this.scareShow = null;
    this.npcYankUntil = 0;
    this.barMode = '';
    this.vizT = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    for (const g of [this.groundGfx, this.roomGfx, this.airGfx, this.screenGfx, this.darkHoles]) g?.destroy();
    this.groundGfx = this.roomGfx = this.airGfx = this.screenGfx = this.darkHoles = null;
    this.darkRect?.destroy(); this.darkRect = null;
    this.api.setStatusIndicator('fear-panic', null);
    this.api.setStatusIndicator('fear-haunt', null);
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.roomGfx) this.roomGfx = scene.add.graphics().setDepth(3.45);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(8.4);
    if (!this.screenGfx) this.screenGfx = scene.add.graphics().setDepth(40).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene)
      ?? new FearAvatar(this.api.scene, this.col(owner), owner);
  }

  private ensureAvatars(): void {
    if (this.isFear('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isFear('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isFear('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isFear('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isFear('player') || this.isFear('npc')) return false;
    if (this.scareShow || this.victims.size || this.sized.size || this.slowed.size || this.playerAvatar || this.npcAvatar) return false;
    return !BOTH.some((o) => {
      const s = this.side(o);
      return s.scare || s.cage || s.grenades.length || s.haunt || s.drips.length || s.forced || s.alphaOwned;
    });
  }

  /** Which way everybody is looking: the cursor for the human, the way it is walking for a bot. */
  private updateFacing(): void {
    const { player, npc, scene } = this.api;
    if (this.alive(player) && this.isFear('player') && !this.sides.player.scare) {
      const ptr = scene.input.activePointer;
      player.facingAngle = Math.atan2(ptr.worldY - player.y, ptr.worldX - player.x);
    }
    if (this.alive(npc) && !npc.netGhost && this.isFear('npc') && !this.sides.npc.scare) {
      const v = (npc.body as Body | null)?.velocity;
      if (v && Math.hypot(v.x, v.y) > 12) npc.facingAngle = Math.atan2(v.y, v.x);
    }
  }

  /** Black goo where it walks (not while it creeps). */
  private updateDrips(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const now = this.now;
    while (s.drips.length && now - s.drips[0].born >= DRIP_MS) s.drips.shift();
    if (now < s.dripAt || this.isCreeping(owner)) return;
    s.dripAt = now + 85;
    if (this.dist(f.x, f.y, s.lastX, s.lastY) < 4) return;
    s.lastX = f.x;
    s.lastY = f.y;
    s.drips.push({ x: f.x + (Math.random() - 0.5) * 16, y: f.y + 12 + Math.random() * 6, born: now, seed: Math.random() * 100, r: 2.5 + Math.random() * 3 });
    if (s.drips.length > 60) s.drips.shift();
  }

  update(_time: number, delta: number): void {
    if (this.idle()) return;
    this.ensureLayers();
    this.ensureAvatars();
    this.wire();
    this.vizT += delta / 1000;
    this.updateFacing();

    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!this.isFear(owner) || !this.alive(f)) {
        // The shadow is gone, and so is everything it was holding up.
        s.scare = null;
        s.cage = null;
        s.grenades = [];
        s.haunt = null;
        s.creepUntil = 0;
        s.primedUntil = 0;
        this.applyCloak(owner);
        while (s.drips.length && this.now - s.drips[0].born >= DRIP_MS) s.drips.shift();
        continue;
      }
      // A creep that simply runs out still uncloaks.
      if (s.creepUntil > 0 && this.now >= s.creepUntil) { s.creepUntil = this.now + 1; this.uncloak(owner); }
      this.updateScare(owner);
      this.updateCage(owner, delta);
      this.updateGrenades(owner);
      this.updateHaunt(owner, delta);
      this.updateDrips(owner);
      this.applyCloak(owner);
    }
    this.updateVictims(delta);
    this.relayFear();
    this.relabelBars();
    this.updateStatus();
    this.paint();
    this.paintScreen();
    this.updateAvatars(delta);
  }

  private updateStatus(): void {
    const me = this.api.player;
    const v = this.victims.get(me);
    const now = this.now;
    this.api.setStatusIndicator('fear-panic', v && now < v.panicUntil && this.alive(me) ? {
      name: 'Panic Attack', emoji: '💢', color: 0xff2a2a, until: v.panicUntil, priority: 30,
      description: 'Every non-click ability you use hurts you and frightens you. Your heart shows — and it is easier to hit.',
    } : null);
    const room = this.myRoom();
    this.api.setStatusIndicator('fear-haunt', room ? {
      name: 'Haunted', emoji: '🚪', color: 0x9a3cff, until: room.until, priority: 25,
      description: 'Shoot a switch to slam its door (or the vent) shut. Whatever reaches an open one gets in.',
    } : null);
  }

  // ── Painting ───────────────────────────────────────────────────────────

  private paint(): void {
    const ground = this.groundGfx!;
    const roomG = this.roomGfx!;
    const air = this.airGfx!;
    for (const g of [ground, roomG, air]) g.clear();
    const t = this.vizT;
    const now = this.now;
    const me = this.api.player;

    for (const owner of BOTH) {
      const s = this.side(owner);
      const tint = this.col(owner);
      const f = this.fighter(owner);
      for (const d of s.drips) drawGooDrip(ground, tint, d.x, d.y, d.r, d.seed, (now - d.born) / DRIP_MS);

      if (s.cage) {
        const c = s.cage;
        const k = (now - c.start) / c.ms;
        const drop = Phaser.Math.Clamp((now - c.start) / CAGE_DROP_MS, 0, 1);
        const fade = Math.min(1, (c.ms - (now - c.start)) / 250);
        drawCage(ground, air, tint, c.x, c.y, this.cageR(c), k, drop, fade);
      }

      for (const g of s.grenades) {
        if (now < g.landAt) {
          const k = (now - g.thrownAt) / PANIC_FLY_MS;
          const gx = g.fromX + (g.x - g.fromX) * k;
          const gy = g.fromY + (g.y - g.fromY) * k;
          drawPanicCanister(air, tint, gx, gy, g.spin + k * 12, 0, 0, t, Math.sin(Math.PI * k) * 60);
        } else {
          const fuse = Phaser.Math.Clamp((now - g.landAt) / PANIC_FUSE_MS, 0, 1);
          drawPanicMarker(ground, tint, g.x, g.y, splashOf(this.fighter(owner), PANIC_R), fuse, t);
          drawPanicCanister(air, tint, g.x, g.y, g.spin + 12, 0.3 + 0.7 * fuse, fuse, t, 0);
          drawCanisterScream(air, tint, g.x, g.y, fuse, t);
        }
      }

      const c = s.scare;
      if (c) {
        if (!c.fired) {
          const k = Phaser.Math.Clamp((now - c.start) / Math.max(1, c.fireAt - c.start), 0, 1);
          const ox = this.alive(f) ? f.x + Math.cos(c.ang) * 12 : c.x;
          const oy = this.alive(f) ? f.y + 6 + Math.sin(c.ang) * 8 : c.y;
          drawBeamTelegraph(air, tint, ox, oy, c.ang, BEAM_LEN, BEAM_W / 2, k, t);
        } else {
          drawBeam(air, tint, c.x, c.y, c.ang, BEAM_LEN, BEAM_W, Phaser.Math.Clamp((now - c.fireAt) / BEAM_MS, 0, 1), t, c.seed);
        }
      }

      if (owner === 'player' && this.isCreeping('player') && this.alive(f)) drawCreepGhost(air, tint, f.x, f.y, t, 1);

      if (s.haunt) s.haunt.draw(roomG, air, tint, t);
    }

    for (const [f, v] of this.victims) {
      if (!this.alive(f) || f.forceInvisible) continue;
      const tint = this.col(v.by);
      const r = this.bodyR(f);
      const beat = beatShape(v.phase);
      if (now < v.panicUntil) {
        const a = Math.min(1, (v.panicUntil - now) / 400);
        drawPanicHeart(air, tint, f.x, f.y, r, beat, t, a);
      }
      // The Fear player's read on them: a small heart over the head, beating as theirs does.
      if (f !== me && v.fear >= 1 && v.by === 'player') {
        drawHeart(air, tint, f.x, f.y - r - 18, 5 + 5 * (v.fear / FEAR_MAX), beat, 0.95);
      }
    }
  }

  /** Everything pinned to the glass: your heart, the panic blur, the lamps, the mask in your face. */
  private paintScreen(): void {
    const g = this.screenGfx!;
    g.clear();
    const { width: W, height: H, scene } = this.api;
    const me = this.api.player;
    const now = this.now;
    const t = this.vizT;
    const mine = this.victims.get(me);

    if (mine && now < mine.panicUntil) {
      const k = Math.min(1, (now - (mine.panicUntil - PANIC_MS)) / 300, (mine.panicUntil - now) / 500);
      drawPanicBlur(g, this.ncol, W, H, k, t);
    }

    // Haunt, on the victim's own screen: the lamps flicker as Lights-Out comes; in, they go out.
    const room = this.myRoom();
    if (room) drawFlicker(g, W, H, room.flicker(), t);
    const blind = !!room && room.blackout && this.alive(me);
    if (blind) {
      if (!this.darkRect) {
        this.darkRect = scene.add.rectangle(W / 2, H / 2, W * 1.4, H * 1.4, 0x020203, 0.96).setDepth(16);
        this.darkHoles = scene.make.graphics({}, false);
        const mask = this.darkHoles.createGeometryMask();
        mask.invertAlpha = true;
        this.darkRect.setMask(mask);
      }
      this.darkRect.setVisible(true);
      this.darkHoles!.clear();
      this.darkHoles!.fillStyle(0xffffff, 1);
      this.darkHoles!.fillCircle(me.x, me.y, VISION_R + Math.sin(t * 3) * 4);
    } else if (this.darkRect) {
      this.darkRect.setVisible(false);
    }

    // Your own heart, when it is Fear you are fighting.
    if (this.isFear('npc') && !this.api.isInvasion && this.alive(me)) {
      const fear = mine?.fear ?? 0;
      if (fear >= 55) drawVignette(g, 0, 0, W, H, ((fear - 55) / 45) * (0.45 + 0.15 * Math.sin(t * 5)), 0x000000);
      drawHeartHud(g, this.ncol, 52, H - 172, fear, mine?.phase ?? 0, 1);
    }

    if (this.scareShow) {
      const k = (now - this.scareShow.start) / SCARE_SHOW_MS;
      if (k >= 1) this.scareShow = null;
      else drawMaskScare(g, this.col(this.scareShow.by), W, H, k, t);
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      const ang = s.scare ? s.scare.ang : f.facingAngle;
      av.setFacing(ang);
      av.setMastered(false);
      if (av instanceof FearAvatar) {
        const c = s.scare;
        const now = this.now;
        const glow = c && !c.fired ? Phaser.Math.Clamp((now - c.start) / Math.max(1, c.fireAt - c.start), 0, 1) : 0;
        const open = c && c.fired ? 1 - Phaser.Math.Clamp((now - c.fireAt) / BEAM_MS, 0, 1) : 0;
        av.setScare(glow, open);
      }
      // Creeping: gone on the other side's screen, a faint shape on your own.
      let alpha = f.forceInvisible ? 0 : f.alpha;
      if (this.isCreeping(owner)) alpha = owner === 'player' ? 0.3 : 0;
      av.update(delta, f.x, f.y, alpha);
    }
  }
}

/** Fear's palette, for anything outside the kit that wants to match it. */
export const FEAR_PALETTE = FEAR;
