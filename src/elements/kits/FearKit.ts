import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';
import { CastContext } from '../Ability';
import { Sfx } from '../../audio';
import { ArmGesture, BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import {
  FEAR, FearAvatar, FearColorFn, FearFx,
  beatShape, drawBleeding, drawBloodSplat, drawCage, drawCloaked, drawCloudEyes, drawDarkCloud, drawGooDrip, drawHeart,
  drawHeartHud, drawHeartRing, drawJumpscare, drawNeedle, drawShade, drawSmokeGrenade, drawThread, drawTooth, drawVignette,
  drawWatchers,
} from './FearVisuals';
import type { KitArenaApi, KitBot, KitModule } from './KitModule';

type Owner = 'player' | 'npc';
type Body = Phaser.Physics.Arcade.Body;
interface Pt { x: number; y: number }
const BOTH: Owner[] = ['player', 'npc'];

/** Fear keeps Silence's element id — saves, recipes, courts and campaign tables all know it by that name. */
export const FEAR_ELEMENT_ID = 'silence';

export const FEAR_ID = {
  needle: 'fear-needle',
  cage: 'fear-cage',
  dark: 'fear-dark',
  pincer: 'fear-pincer',
  agora: 'fear-agora',
} as const;
const FEAR_ABILITY_IDS = new Set<string>(Object.values(FEAR_ID));

// ── Extreme Fear (passive) ───────────────────────────────────────────────
const FEAR_MAX = 100;
/** A strike on a body at 100 fear deals this much more (scaled linearly below that). */
const AMP_MAX = 0.6;
/** What a strike spends: this share of the fear they had, plus the flat amount. */
const SPEND_FRAC = 0.3;
const SPEND_FLAT = 4;
/** Fear starts to ebb this long after it was last fed, at this rate. */
const DECAY_DELAY_MS = 2500;
const DECAY_PER_S = 4;
const BPM_CALM = 62;
const BPM_PER_FEAR = 1.3;
/** Each tooth in the smile: this much more damage on everything you deal. */
const TOOTH_BONUS = 0.04;
const TOOTH_CAP = 10;
const TOOTH_FLOOR_CAP = 12;
const TOOTH_PICK_R = 24;

// ── Trypanophobia (click) ────────────────────────────────────────────────
const NEEDLE_SPEED = 640;
const NEEDLE_RANGE = 430;
const NEEDLE_HIT_R = 7;
const NEEDLE_DMG = 6;
const RIP_MS = 2000;
const RIP_DMG = 10;
const NEEDLE_FEAR_PER_S = 5;

// ── Claustrophobia (E) ───────────────────────────────────────────────────
const CAGE_RANGE = 420;
const CAGE_MS = 5000;
/** Half the cage's side, at the drop and at the end. */
const CAGE_R0 = 130;
const CAGE_R1 = 44;
const CAGE_DROP_MS = 180;
const CAGE_FEAR_PER_S = 14;

// ── Nyctophobia (R) ──────────────────────────────────────────────────────
const DARK_RANGE = 440;
const DARK_FLY_MS = 520;
const DARK_GROW_MS = 3200;
const DARK_MS = 8500;
const DARK_FADE_MS = 700;
const DARK_R0 = 36;
const DARK_R1 = 175;
const DARK_FEAR_PER_S = 10;
const VISION_R = 52;
const SCARE_R = 160;
const SCARE_CD = 1400;
const SCARE_DMG = 6;
const SCARE_PER_FEAR = 0.45;
const SCARE_FLEE_MS = 1100;
const SCARE_FLEE_SPEED = 300;
const SCARE_SHOW_MS = 700;

// ── Spectrophobia (F) ────────────────────────────────────────────────────
const PINCER_MS = 7000;
const STAB_RANGE = 165;
const STAB_W = 14;
const STAB_MS = 300;
const STAB_DMG = 14;
const BLEED_MS = 5000;
const SHADE_MS = 6000;
const SHADE_DELAY_MS = 900;
const SHADE_TOUCH_CD = 600;
const SHADE_DMG = 6;
const SHADE_FEAR = 12;

// ── Agoraphobia (Q) ──────────────────────────────────────────────────────
const AGORA_MS = 8000;
const RING_R = 72;
const HEART_GRACE_MS = 450;
const HEART_TICK_MS = 500;
const HEART_DMG = 7;
const AGORA_FEAR_PER_S = 8;
/** How fast the heart wanders off on its own, and how much faster per point of instability. */
const DRIFT_SPEED = 70;
const DRIFT_MAX = 230;
const INSTAB_CAP = 2.5;
/** How well a bot keeps its heart in, by difficulty level. */
const BOT_HEART_GAIN = [1.0, 1.6, 2.3, 3.0, 3.8];
const HUSK_HEART_GAIN = 1.3;

const FEAR_RELAY_MS = 150;
const DRIP_MS = 3500;
const SPLAT_MS = 6000;

// ── State ────────────────────────────────────────────────────────────────

interface Needle {
  x: number; y: number; vx: number; vy: number; ang: number; flown: number;
  stuck: Fighter | null; ox: number; oy: number; stuckAt: number; dead: boolean;
}

interface Tooth { id: number; by: Owner; x: number; y: number; rot: number; born: number }

interface Cage { x: number; y: number; start: number; inside: Map<Fighter, boolean> }

interface Dark { fromX: number; fromY: number; x: number; y: number; thrownAt: number; landAt: number; until: number; seed: number; popped: boolean }

/** The heart's wander away from its ring, for a body this machine plays the minigame for. */
interface Heart { x: number; y: number; vx: number; vy: number; wantVx: number; wantVy: number; turnAt: number; instab: number; outMs: number; tickAt: number }

interface Side {
  needles: Needle[];
  teeth: number;
  cage: Cage | null;
  dark: Dark | null;
  pincerUntil: number;
  stab: { at: number; ang: number } | null;
  scareAt: number;
  agora: { start: number; until: number } | null;
  drips: Array<{ x: number; y: number; born: number; seed: number; r: number }>;
  dripAt: number;
  lastX: number; lastY: number;
  relayAt: number;
  relayed: number;
}

function makeSide(): Side {
  return {
    needles: [], teeth: 0, cage: null, dark: null, pincerUntil: 0, stab: null, scareAt: -1e9, agora: null,
    drips: [], dripAt: 0, lastX: 0, lastY: 0, relayAt: 0, relayed: -1,
  };
}

interface Shade { by: Owner; until: number; trail: Array<{ t: number; x: number; y: number }>; x: number; y: number; look: number; touchAt: number; born: number; seed: number }

/** What Fear has done to one body. */
interface Victim {
  by: Owner;
  fear: number;
  gainAt: number;
  shade: Shade | null;
  bleedUntil: number;
  /** Agoraphobia, played by this machine for a bot or a husk. */
  heart: Heart | null;
  /** Agoraphobia, played on the victim's own machine: their heart is out right now. */
  remoteOut: boolean;
  remoteOutMs: number;
  remoteTickAt: number;
  fleeUntil: number;
  /** 0..1 through the current heartbeat. */
  phase: number;
  seed: number;
}

/** Agoraphobia on this machine's own player: the heart is on their cursor. */
interface MyHeart extends Heart { by: Owner; until: number; lastHp: number; out: boolean; sentOut: boolean; jx: number; jy: number }

// ── Arena API ────────────────────────────────────────────────────────────

/** Fear's adapter: the shared one, plus the movement lock it shares with Friction. */
export interface FearArenaApi extends KitArenaApi {
  /** While in the future, WASD is blocked and whatever velocity the kit set stands. */
  setPlayerYankUntil(t: number): void;
}

// ── FearKit ──────────────────────────────────────────────────────────────

/**
 * Fear — a black shadow that drips goo, with no eyes and a mouth with no teeth in it.
 *
 * **Extreme Fear** (passive): every enemy has a heart, shown on their own screen, that beats faster
 * the more afraid they are (0–100). Your strikes hit a frightened enemy harder — up to +60% — and
 * spend some of the fear. Fear comes from the phobias themselves: needles sitting in you, the cage,
 * the dark, your own ghost, the watchers.
 *
 * - **Trypanophobia** (click) — a needle on a string. It sticks; 2s later the string rips it out
 *   with a spray of blood and a tooth, which falls on the floor. Walk over your teeth to put them in
 *   your smile: +4% damage each, up to ten.
 * - **Claustrophobia** (E) — a rusty cage dropped on the cursor, shrinking for 5s. Nobody gets in or
 *   out, you included; shots pass through the bars. Fear builds inside.
 * - **Nyctophobia** (R) — a smoke grenade that grows into a dark full of red eyes. Enemies inside see
 *   only a small circle around themselves and gain fear; you turn into a featureless cloud in it,
 *   and your click jumpscares — damage that grows with their fear, and they run.
 * - **Spectrophobia** (F) — a pincer out of your back for 7s; the click stabs with it. The stabbed
 *   bleed, and their own black ghost follows a beat behind them: when it catches up, it hurts and
 *   frightens them.
 * - **Agoraphobia** (Q) — watchers all round the edge of the screen. The enemy's heart is stuck to
 *   their cursor and keeps wandering off: out of its ring for too long, it hurts. Your hits make it
 *   shake harder.
 *
 * Each side has its own state. Online the owner's sim decides every hit; what the other machine
 * cannot derive travels as `fear-*` pseudo-casts (see `replayNet`) — and Agoraphobia's heart is
 * played on the victim's machine, which reports when it is out (`fear-ho`).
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
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private veilGfx: Phaser.GameObjects.Graphics | null = null;
  private topGfx: Phaser.GameObjects.Graphics | null = null;
  private screenGfx: Phaser.GameObjects.Graphics | null = null;
  private darkRect: Phaser.GameObjects.Rectangle | null = null;
  private darkHoles: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private victims = new Map<Fighter, Victim>();
  private floorTeeth: Tooth[] = [];
  private nextTooth = 1;
  private splats: Array<{ x: number; y: number; r: number; born: number; seed: number; by: Owner }> = [];
  private me: MyHeart | null = null;
  private scareShow: { start: number; teeth: number; by: Owner } | null = null;
  private npcYankUntil = 0;
  private barMode = '';
  private vizT = 0;

  constructor(api: FearArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
    this.pfx = new FearFx(api.scene, this.pcol);
    this.nfx = new FearFx(api.scene, this.ncol);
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
   * Every Fear hit goes through here — and only on the sim that decides it. A `strike` is a blow:
   * it lands harder on a frightened body and spends the fear. `dread` is the phobia itself (the
   * ghost, the heart): it neither spends nor is amplified.
   */
  private hit(owner: Owner, t: Fighter, base: number, kind: 'strike' | 'dread'): void {
    if (!this.simulates(owner) || base <= 0 || !this.alive(t)) return;
    const s = this.side(owner);
    let dmg = base * (1 + TOOTH_BONUS * s.teeth);
    const v = this.victims.get(t);
    if (kind === 'strike' && v && v.fear >= 1) {
      dmg *= 1 + (AMP_MAX * v.fear) / FEAR_MAX;
      const spent = Math.min(v.fear, v.fear * SPEND_FRAC + SPEND_FLAT);
      v.fear -= spent;
      this.fx(owner).fearCrack(t.x, t.y - this.bodyR(t) - 14, spent);
    }
    if (v?.heart) v.heart.instab = Math.min(INSTAB_CAP, v.heart.instab + 0.2 + dmg * 0.01);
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

  // ── Extreme Fear ───────────────────────────────────────────────────────

  private victim(t: Fighter, by: Owner): Victim {
    let v = this.victims.get(t);
    if (!v) {
      v = {
        by, fear: 0, gainAt: 0, shade: null, bleedUntil: 0, heart: null, remoteOut: false, remoteOutMs: 0, remoteTickAt: 0,
        fleeUntil: 0, phase: Math.random(), seed: 1 + Math.floor(Math.random() * 9973),
      };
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

  /** Fear ebbs, hearts beat, ghosts follow, hearts in the bots' and husks' Agoraphobia wander. */
  private updateVictims(delta: number): void {
    const dt = delta / 1000;
    const now = this.now;
    for (const [t, v] of this.victims) {
      if (!this.alive(t)) { this.victims.delete(t); continue; }
      if (this.simulates(v.by) && now - v.gainAt > DECAY_DELAY_MS) v.fear = Math.max(0, v.fear - DECAY_PER_S * dt);
      const bpm = BPM_CALM + v.fear * BPM_PER_FEAR;
      v.phase += (dt * bpm) / 60;
      if (v.phase >= 1) {
        v.phase -= 1;
        if (t === this.api.player && this.isFear('npc') && v.fear >= 30) Sfx.play('heartbeat', { volume: 0.12 + (0.3 * v.fear) / FEAR_MAX });
      }
      if (v.shade) this.updateShade(t, v, v.shade);
      if (v.heart) {
        const a = this.side(v.by).agora;
        if (!a) { v.heart = null; continue; }
        const gain = t === this.api.npc ? BOT_HEART_GAIN[Phaser.Math.Clamp(this.api.npcLevel, 0, 4)] : HUSK_HEART_GAIN;
        this.wander(v.heart, delta);
        v.heart.x -= v.heart.x * gain * dt;
        v.heart.y -= v.heart.y * gain * dt;
        this.heartPain(v.by, t, v.heart, Math.hypot(v.heart.x, v.heart.y) > RING_R, delta);
      }
      if (v.remoteOut && this.side(v.by).agora) {
        v.remoteOutMs += delta;
        if (v.remoteOutMs >= HEART_GRACE_MS && now >= v.remoteTickAt) {
          v.remoteTickAt = now + HEART_TICK_MS;
          this.hit(v.by, t, HEART_DMG, 'dread');
        }
      } else v.remoteOutMs = 0;
    }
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

  // ── The click ──────────────────────────────────────────────────────────

  /** Click: a jumpscare inside your dark, a stab with the pincer out, otherwise a needle. */
  doClick(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    if (this.inDarkOf(owner, f)) { this.jumpscare(owner); return; }
    if (this.now < s.pincerUntil) { this.stab(owner, tx, ty); return; }
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.needles.push({
      x: f.x + Math.cos(ang) * 22, y: f.y + Math.sin(ang) * 22,
      vx: Math.cos(ang) * NEEDLE_SPEED, vy: Math.sin(ang) * NEEDLE_SPEED, ang, flown: 0,
      stuck: null, ox: 0, oy: 0, stuckAt: 0, dead: false,
    });
    this.gesture(owner, 'punch', ang);
    this.sfx(owner, 'whoosh', f.x, 1.9, 0.35);
  }

  private stick(owner: Owner, n: Needle, t: Fighter): void {
    const r = this.bodyR(t) * 0.75;
    let ox = n.x - t.x;
    let oy = n.y - t.y;
    const d = Math.hypot(ox, oy);
    if (d > r) { ox = (ox / d) * r; oy = (oy / d) * r; }
    n.stuck = t; n.ox = ox; n.oy = oy; n.stuckAt = this.now;
    this.fx(owner).prick(t.x + ox, t.y + oy);
    this.sfx(owner, 'stab', t.x, 1.7, 0.4);
  }

  private updateNeedles(owner: Owner, delta: number): void {
    const s = this.side(owner);
    const dt = delta / 1000;
    for (const n of s.needles) {
      if (n.dead) continue;
      if (n.stuck) {
        const t = n.stuck;
        if (!this.alive(t)) { n.dead = true; continue; }
        n.x = t.x + n.ox;
        n.y = t.y + n.oy;
        this.addFear(owner, t, NEEDLE_FEAR_PER_S * dt);
        if (this.now - n.stuckAt >= RIP_MS) this.rip(owner, n);
        continue;
      }
      const step = NEEDLE_SPEED * dt;
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      n.flown += step;
      if (n.flown > NEEDLE_RANGE || !this.api.bounds.contains(n.x, n.y)) { n.dead = true; continue; }
      if (!this.simulates(owner)) continue;
      for (const t of this.targetsOf(owner)) {
        if (this.dist(n.x, n.y, t.x, t.y) > this.bodyR(t) + NEEDLE_HIT_R) continue;
        this.stick(owner, n, t);
        this.hit(owner, t, NEEDLE_DMG, 'strike');
        if (this.isRemote(t)) this.relay(owner, 'fear-stk');
        break;
      }
    }
    s.needles = s.needles.filter((n) => !n.dead);
  }

  /** The string snaps taut: the needle comes out, and a tooth comes with it. */
  private rip(owner: Owner, n: Needle): void {
    n.dead = true;
    const t = n.stuck!;
    const f = this.fighter(owner);
    const ang = Math.atan2(f.y - t.y, f.x - t.x);
    const spot = this.clampToArena(
      t.x + Math.cos(ang) * (this.bodyR(t) + 26) + (Math.random() - 0.5) * 24,
      t.y + Math.sin(ang) * (this.bodyR(t) + 26) + (Math.random() - 0.5) * 24,
    );
    this.fx(owner).rip(n.x, n.y, ang, spot.x, spot.y);
    this.splats.push({ x: t.x + Math.cos(ang) * 14, y: t.y + 10, r: 7 + Math.random() * 4, born: this.now, seed: Math.random() * 100, by: owner });
    if (this.splats.length > 30) this.splats.shift();
    this.sfx(owner, 'stab', t.x, 0.8, 0.6);
    if (!this.simulates(owner)) return; // the tooth arrives from the owner (`fear-th`)
    this.hit(owner, t, RIP_DMG, 'strike');
    const id = this.nextTooth++;
    this.scene().time.delayedCall(380, () => this.dropTooth(id, owner, spot.x, spot.y));
    this.relay(owner, `fear-th:${id}:${Math.round(spot.x)}:${Math.round(spot.y)}`);
  }

  private scene(): Phaser.Scene { return this.api.scene; }

  private dropTooth(id: number, by: Owner, x: number, y: number): void {
    if (this.floorTeeth.some((q) => q.id === id)) return;
    this.floorTeeth.push({ id, by, x, y, rot: Math.random() * Math.PI * 2, born: this.now });
    while (this.floorTeeth.length > TOOTH_FLOOR_CAP) this.floorTeeth.shift();
  }

  private updateTeeth(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.simulates(owner) || s.teeth >= TOOTH_CAP) return;
    for (const q of this.floorTeeth) {
      if (q.by !== owner || this.dist(f.x, f.y, q.x, q.y) > TOOTH_PICK_R + this.bodyR(f) * 0.5) continue;
      this.takeTooth(owner, q.id);
      this.relay(owner, `fear-tp:${q.id}`);
      return;
    }
  }

  private takeTooth(owner: Owner, id: number): void {
    const i = this.floorTeeth.findIndex((q) => q.id === id);
    if (i < 0) return;
    this.floorTeeth.splice(i, 1);
    const s = this.side(owner);
    s.teeth = Math.min(TOOTH_CAP, s.teeth + 1);
    const f = this.fighter(owner);
    this.fx(owner).toothIn(f.x, f.y + 3);
    this.sfx(owner, 'clang', f.x, 2.4, 0.25);
  }

  // ── Claustrophobia ─────────────────────────────────────────────────────

  doCage(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const p = this.within(f, tx, ty, CAGE_RANGE);
    this.side(owner).cage = { x: p.x, y: p.y, start: this.now, inside: new Map() };
    this.gesture(owner, 'slam', Math.atan2(p.y - f.y, p.x - f.x));
    this.scene().time.delayedCall(CAGE_DROP_MS, () => {
      this.fx(owner).cageSlam(p.x, p.y, CAGE_R0);
      this.sfx(owner, 'clang', p.x, 0.6, 0.8);
    });
  }

  private cageR(c: Cage): number {
    const k = Phaser.Math.Clamp((this.now - c.start) / CAGE_MS, 0, 1);
    return CAGE_R0 + (CAGE_R1 - CAGE_R0) * k;
  }

  private updateCage(owner: Owner, delta: number): void {
    const s = this.side(owner);
    const c = s.cage;
    if (!c) return;
    if (this.now - c.start >= CAGE_MS) { s.cage = null; return; }
    const r = this.cageR(c);
    const targets = this.targetsOf(owner);
    for (const f of this.allFighters()) {
      if (!this.alive(f)) continue;
      let inside = c.inside.get(f);
      if (inside === undefined) { inside = Math.abs(f.x - c.x) < r && Math.abs(f.y - c.y) < r; c.inside.set(f, inside); }
      this.keepToCage(f, c, r, inside);
      if (inside && targets.includes(f)) this.addFear(owner, f, (CAGE_FEAR_PER_S * delta) / 1000);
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
      // Out through the nearest wall.
      if (lim - Math.abs(dx) < lim - Math.abs(dy)) { nx = c.x + (dx >= 0 ? 1 : -1) * lim; hitX = true; }
      else { ny = c.y + (dy >= 0 ? 1 : -1) * lim; hitY = true; }
    }
    if (!hitX && !hitY) return;
    if (!body) { f.setPosition(nx, ny); return; }
    // Keep the slide along the bars; lose the part pushing through them.
    const vx = body.velocity.x;
    const vy = body.velocity.y;
    const sx = Math.sign(nx - c.x) || 1;
    const sy = Math.sign(ny - c.y) || 1;
    const keepVx = hitX ? (inside ? (vx * sx > 0 ? 0 : vx) : (vx * sx < 0 ? 0 : vx)) : vx;
    const keepVy = hitY ? (inside ? (vy * sy > 0 ? 0 : vy) : (vy * sy < 0 ? 0 : vy)) : vy;
    body.reset(nx, ny);
    body.setVelocity(keepVx, keepVy);
  }

  // ── Nyctophobia ────────────────────────────────────────────────────────

  doDark(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const p = this.within(f, tx, ty, DARK_RANGE);
    const now = this.now;
    this.side(owner).dark = {
      fromX: f.x, fromY: f.y, x: p.x, y: p.y, thrownAt: now, landAt: now + DARK_FLY_MS,
      until: now + DARK_FLY_MS + DARK_MS, seed: Math.random() * 100, popped: false,
    };
    this.gesture(owner, 'punch', Math.atan2(p.y - f.y, p.x - f.x));
    this.sfx(owner, 'whoosh', f.x, 0.8, 0.5);
  }

  /** The cloud's radius now (0 while the grenade is in the air). */
  private darkR(d: Dark): number {
    if (this.now < d.landAt) return 0;
    const k = Phaser.Math.Clamp((this.now - d.landAt) / DARK_GROW_MS, 0, 1);
    return DARK_R0 + (DARK_R1 - DARK_R0) * (1 - (1 - k) * (1 - k));
  }

  private darkLife(d: Dark): number {
    return Phaser.Math.Clamp(Math.min((this.now - d.landAt) / 300, (d.until - this.now) / DARK_FADE_MS), 0, 1);
  }

  /** Whether `f` is standing in `owner`'s dark. */
  private inDarkOf(owner: Owner, f: Fighter): boolean {
    const d = this.side(owner).dark;
    if (!d || this.now < d.landAt || this.darkLife(d) < 0.35) return false;
    return this.dist(f.x, f.y, d.x, d.y) < this.darkR(d) * 0.92;
  }

  private updateDark(owner: Owner, delta: number): void {
    const s = this.side(owner);
    const d = s.dark;
    if (!d) return;
    if (this.now >= d.until) { s.dark = null; return; }
    if (!d.popped && this.now >= d.landAt) {
      d.popped = true;
      this.fx(owner).smokePop(d.x, d.y);
      this.sfx(owner, 'smoke', d.x, 0.7, 0.7);
    }
    for (const t of this.targetsOf(owner)) {
      if (this.inDarkOf(owner, t)) this.addFear(owner, t, (DARK_FEAR_PER_S * delta) / 1000);
    }
  }

  /** Out of the dark, in their face: damage that grows with their fear, and they run. */
  private jumpscare(owner: Owner): void {
    const s = this.side(owner);
    if (this.now - s.scareAt < SCARE_CD) return;
    s.scareAt = this.now;
    const f = this.fighter(owner);
    this.fx(owner).scare(f.x, f.y, SCARE_R);
    this.gesture(owner, 'clap', f.facingAngle);
    this.sfx(owner, 'fear-jumpscare', f.x, 1, 0.8);
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (this.dist(f.x, f.y, t.x, t.y) > SCARE_R + this.bodyR(t)) continue;
      this.hit(owner, t, SCARE_DMG + SCARE_PER_FEAR * this.fearOf(t), 'strike');
      this.flee(owner, t, f.x, f.y);
    }
  }

  private flee(owner: Owner, t: Fighter, sx: number, sy: number): void {
    if (!this.alive(t)) return;
    const v = this.victim(t, owner);
    v.fleeUntil = this.now + SCARE_FLEE_MS;
    if (this.isRemote(t)) { this.relay(owner, `fear-js:${Math.round(sx)}:${Math.round(sy)}`); return; }
    const ang = Math.atan2(t.y - sy, t.x - sx);
    this.drive(t, Math.cos(ang) * SCARE_FLEE_SPEED, Math.sin(ang) * SCARE_FLEE_SPEED, SCARE_FLEE_MS);
    if (t === this.api.player) this.scareShow = { start: this.now, teeth: this.side(owner).teeth, by: owner };
    this.sfx(owner, 'fear-scream', t.x, 1.1, 0.5);
  }

  // ── Spectrophobia ──────────────────────────────────────────────────────

  doPincer(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    this.side(owner).pincerUntil = this.now + PINCER_MS;
    this.gesture(owner, 'flex');
    this.sfx(owner, 'stab', f.x, 0.45, 0.7);
  }

  private stab(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.stab = { at: this.now, ang };
    this.sfx(owner, 'whoosh', f.x, 1.3, 0.5);
    if (!this.simulates(owner)) return;
    const ox = f.x + Math.cos(ang) * 14;
    const oy = f.y - 10 + Math.sin(ang) * 10;
    const ex = ox + Math.cos(ang) * (STAB_RANGE + 18);
    const ey = oy + Math.sin(ang) * (STAB_RANGE + 18);
    for (const t of this.targetsOf(owner)) {
      if (this.segDist(ox, oy, ex, ey, t.x, t.y) > this.bodyR(t) + STAB_W) continue;
      this.hit(owner, t, STAB_DMG, 'strike');
      this.haunt(owner, t);
      this.fx(owner).stabHit(t.x, t.y, ang);
      this.sfx(owner, 'stab', t.x, 1, 0.7);
      if (this.isRemote(t)) this.relay(owner, 'fear-sh');
    }
  }

  /** Bleed, and from the wound their own ghost, a beat behind them. */
  private haunt(owner: Owner, t: Fighter): void {
    const v = this.victim(t, owner);
    v.bleedUntil = this.now + BLEED_MS;
    if (v.shade) { v.shade.until = this.now + SHADE_MS; v.shade.by = owner; return; }
    v.shade = {
      by: owner, until: this.now + SHADE_MS, trail: [], x: t.x, y: t.y, look: 0,
      touchAt: this.now + SHADE_DELAY_MS, born: this.now, seed: Math.random() * 100,
    };
    this.fx(owner).shadeRise(t.x, t.y, this.bodyR(t));
  }

  private updateShade(t: Fighter, v: Victim, sh: Shade): void {
    const now = this.now;
    if (now >= sh.until) { v.shade = null; return; }
    sh.trail.push({ t: now, x: t.x, y: t.y });
    while (sh.trail.length > 1 && sh.trail[1].t <= now - SHADE_DELAY_MS) sh.trail.shift();
    const head = sh.trail[0];
    if (head.t <= now - SHADE_DELAY_MS + 40) { sh.x = head.x; sh.y = head.y; }
    if (this.dist(sh.x, sh.y, t.x, t.y) > 2) sh.look = Math.atan2(t.y - sh.y, t.x - sh.x);
    if (now < sh.touchAt || this.dist(sh.x, sh.y, t.x, t.y) > this.bodyR(t) * 1.1) return;
    sh.touchAt = now + SHADE_TOUCH_CD;
    this.fx(sh.by).fearCrack(t.x, t.y - 10, 10);
    this.hit(sh.by, t, SHADE_DMG, 'dread');
    this.addFear(sh.by, t, SHADE_FEAR);
  }

  // ── Agoraphobia ────────────────────────────────────────────────────────

  doAgora(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const now = this.now;
    this.side(owner).agora = { start: now, until: now + AGORA_MS };
    this.gesture(owner, 'raise');
    Sfx.play('fear-breath', { volume: 0.7 });
    for (const t of this.targetsOf(owner)) {
      const v = this.victim(t, owner);
      if (t === this.api.player) {
        this.me = { ...this.freshHeart(), by: owner, until: now + AGORA_MS, lastHp: t.hp, out: false, sentOut: false, jx: 0, jy: 0 };
      } else if (this.isRemote(t)) {
        v.remoteOut = false;
      } else {
        v.heart = this.freshHeart();
      }
    }
  }

  private freshHeart(): Heart {
    return { x: 0, y: 0, vx: 0, vy: 0, wantVx: 0, wantVy: 0, turnAt: 0, instab: 0, outMs: 0, tickAt: 0 };
  }

  /** The heart's own wander: a new direction every so often, faster the less stable it is. */
  private wander(h: Heart, delta: number): void {
    const dt = delta / 1000;
    if (this.now >= h.turnAt) {
      h.turnAt = this.now + 280 + Math.random() * 360;
      const a = Math.random() * Math.PI * 2;
      const sp = DRIFT_SPEED * (1 + h.instab) * (0.6 + Math.random() * 0.8);
      h.wantVx = Math.cos(a) * sp;
      h.wantVy = Math.sin(a) * sp;
    }
    const k = Math.min(1, dt * 5);
    h.vx += (h.wantVx - h.vx) * k;
    h.vy += (h.wantVy - h.vy) * k;
    h.x = Phaser.Math.Clamp(h.x + h.vx * dt, -DRIFT_MAX, DRIFT_MAX);
    h.y = Phaser.Math.Clamp(h.y + h.vy * dt, -DRIFT_MAX, DRIFT_MAX);
  }

  /** Out of the ring for longer than the grace: it hurts, every tick. */
  private heartPain(owner: Owner, t: Fighter, h: Heart, out: boolean, delta: number): void {
    if (!out) { h.outMs = Math.max(0, h.outMs - delta * 2); return; }
    h.outMs += delta;
    if (h.outMs < HEART_GRACE_MS || this.now < h.tickAt) return;
    h.tickAt = this.now + HEART_TICK_MS;
    this.hit(owner, t, HEART_DMG, 'dread');
  }

  private updateAgora(owner: Owner, delta: number): void {
    const s = this.side(owner);
    if (!s.agora) return;
    if (this.now >= s.agora.until) { s.agora = null; return; }
    for (const t of this.targetsOf(owner)) this.addFear(owner, t, (AGORA_FEAR_PER_S * delta) / 1000);
  }

  /** This machine's own player, with their heart on their cursor. */
  private updateMyHeart(delta: number): void {
    const m = this.me;
    const p = this.api.player;
    if (!m) return;
    if (this.now >= m.until || !this.alive(p) || !this.side(m.by).agora) {
      if (m.sentOut) this.api.broadcast('fear-ho:0');
      this.me = null;
      return;
    }
    // Hurt while it is up, and the heart gets harder to hold.
    if (p.hp < m.lastHp) m.instab = Math.min(INSTAB_CAP, m.instab + (m.lastHp - p.hp) * 0.03);
    m.lastHp = p.hp;
    this.wander(m, delta);
    const shake = 1.5 + m.instab * 2.5;
    m.jx = (Math.random() - 0.5) * shake * 2;
    m.jy = (Math.random() - 0.5) * shake * 2;
    const { hx, hy, cx, cy } = this.myHeartSpot(m);
    m.out = this.dist(hx, hy, cx, cy) > RING_R;
    if (this.simulates(m.by)) this.heartPain(m.by, p, m, m.out, delta);
    else if (m.out !== m.sentOut) {
      // Online: the owner of the Agoraphobia decides the damage; tell it where the heart is.
      m.sentOut = m.out;
      this.api.broadcast(`fear-ho:${m.out ? 1 : 0}`);
    }
  }

  private myHeartSpot(m: MyHeart): { hx: number; hy: number; cx: number; cy: number } {
    // The arena is laid out in logical 960×640 and never scrolls: the middle of the view is fixed.
    const ptr = this.api.pointer;
    return { hx: ptr.worldX + m.x + m.jx, hy: ptr.worldY + m.y + m.jy, cx: this.api.width / 2, cy: this.api.height / 2 };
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
    switch (parts[0]) {
      case 'fear-lv':
        if (this.alive(me)) this.victim(me, 'npc').fear = Phaser.Math.Clamp(n(1), 0, FEAR_MAX);
        break;
      case 'fear-stk': {
        if (!this.alive(me)) break;
        const s = this.sides.npc;
        let nd = [...s.needles].reverse().find((q) => !q.stuck && !q.dead);
        if (!nd) {
          const a = Math.atan2(me.y - this.api.npc.y, me.x - this.api.npc.x);
          nd = { x: me.x, y: me.y, vx: 0, vy: 0, ang: a, flown: 0, stuck: null, ox: 0, oy: 0, stuckAt: 0, dead: false };
          s.needles.push(nd);
        }
        this.stick('npc', nd, me);
        break;
      }
      case 'fear-th':
        this.dropTooth(n(1), 'npc', this.mirrorX(n(2)), n(3));
        break;
      case 'fear-tp':
        this.takeTooth('npc', n(1));
        break;
      case 'fear-js': {
        if (!this.alive(me)) break;
        const sx = this.mirrorX(n(1));
        const v = this.victim(me, 'npc');
        v.fleeUntil = this.now + SCARE_FLEE_MS;
        const ang = Math.atan2(me.y - n(2), me.x - sx);
        this.drive(me, Math.cos(ang) * SCARE_FLEE_SPEED, Math.sin(ang) * SCARE_FLEE_SPEED, SCARE_FLEE_MS);
        this.scareShow = { start: this.now, teeth: this.sides.npc.teeth, by: 'npc' };
        break;
      }
      case 'fear-sh':
        if (this.alive(me)) this.haunt('npc', me);
        break;
      case 'fear-ho': {
        const t = this.api.npc;
        if (!this.alive(t)) break;
        this.victim(t, 'player').remoteOut = n(1) === 1;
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
    if (pointer.leftButtonDown()) p.castAbility(FEAR_ID.needle, ctx());
    if (just(eKey)) p.castAbility(FEAR_ID.cage, ctx());
    if (just(rKey)) p.castAbility(FEAR_ID.dark, ctx());
    if (just(fKey)) p.castAbility(FEAR_ID.pincer, ctx());
    if (just(qKey)) p.castAbility(FEAR_ID.agora, ctx());
  }

  // ── What ArenaScene asks ───────────────────────────────────────────────

  locksNpc(time: number): boolean { return time < this.npcYankUntil; }

  /** Running from a jumpscare: no control, no dodge. */
  isPlayerControlLost(): boolean {
    return this.now < (this.victims.get(this.api.player)?.fleeUntil ?? 0);
  }

  /** A bot standing in the player's dark cannot see them. */
  npcBlinded(): boolean {
    return this.isFear('player') && !this.api.isInvasion && this.alive(this.api.npc) && this.inDarkOf('player', this.api.npc);
  }

  getBarRatio(abilityId: string): number | null {
    if (!FEAR_ABILITY_IDS.has(abilityId) || !this.isFear('player')) return null;
    const s = this.sides.player;
    const p = this.api.player;
    if (abilityId === FEAR_ID.needle && this.inDarkOf('player', p)) return Phaser.Math.Clamp((this.now - s.scareAt) / SCARE_CD, 0, 1);
    if (abilityId === FEAR_ID.pincer && this.now < s.pincerUntil) return Phaser.Math.Clamp((s.pincerUntil - this.now) / PINCER_MS, 0, 1);
    return null;
  }

  /** The click card says what the click will do right now. */
  private relabelBars(): void {
    const s = this.sides.player;
    const p = this.api.player;
    const mode = !this.isFear('player') ? '' : this.inDarkOf('player', p) ? 'scare' : this.now < s.pincerUntil ? 'stab' : 'needle';
    if (mode === this.barMode) return;
    this.barMode = mode;
    const label = mode === 'scare' ? 'Jumpscare' : mode === 'stab' ? 'Pincer Stab' : null;
    const desc = mode === 'scare'
      ? 'Jumpscare everyone near you: damage that grows with their fear, and they run.'
      : mode === 'stab' ? 'Stab with the pincer: they bleed, and their own ghost follows them.' : null;
    const base = p.element.abilities.find((a) => a.id === FEAR_ID.needle);
    for (const bar of this.api.abilityBars) {
      if (bar.abilityId !== FEAR_ID.needle || !base) continue;
      bar.lbl?.setText(`${base.displayKey}  ${label ?? base.name}`);
      bar.desc?.setText(desc ?? base.description);
    }
  }

  /** FormRevert contract: the pincer is grown, so it can be cut away. */
  revertForms(f: Fighter): string[] {
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (this.fighter(owner) !== f || this.now >= s.pincerUntil) continue;
      s.pincerUntil = 0;
      return ['Pincer'];
    }
    return [];
  }

  // ── Bot ────────────────────────────────────────────────────────────────
  //
  // The kit's reads of what each key would do right now. All side-effect free.

  /** Nyctophobia → jumpscare: we are in our dark, they are close, the scare is ready. */
  npcFearScareReady(t: Fighter): boolean {
    const n = this.api.npc;
    return this.inDarkOf('npc', n) && this.now - this.sides.npc.scareAt >= SCARE_CD
      && this.dist(n.x, n.y, t.x, t.y) < SCARE_R * 0.85;
  }

  /** Nyctophobia → jumpscare, the set-up: a spot inside our dark as close to them as the dark allows. */
  npcFearLurkSpot(t: Fighter): Pt | null {
    const d = this.sides.npc.dark;
    if (!d || this.now < d.landAt || this.darkLife(d) < 0.6) return null;
    const r = this.darkR(d) * 0.75;
    const dd = this.dist(t.x, t.y, d.x, d.y);
    if (dd > r + SCARE_R) return null;
    const k = dd > r ? r / dd : 1;
    return { x: d.x + (t.x - d.x) * k, y: d.y + (t.y - d.y) * k };
  }

  /** Claustrophobia → Nyctophobia: they are stuck in our cage, so smoke it — they cannot walk out of the dark. */
  npcFearSmokeCage(t: Fighter): Pt | null {
    const c = this.sides.npc.cage;
    if (!c || !c.inside.get(t) || this.sides.npc.dark || CAGE_MS - (this.now - c.start) < 2200) return null;
    return { x: c.x, y: c.y };
  }

  /** A tooth of ours on the floor nearby, while there is room in the smile. */
  npcFearToothSpot(): Pt | null {
    if (this.sides.npc.teeth >= TOOTH_CAP) return null;
    const n = this.api.npc;
    let best: Tooth | null = null;
    let bestD = 260;
    for (const q of this.floorTeeth) {
      if (q.by !== 'npc') continue;
      const d = this.dist(n.x, n.y, q.x, q.y);
      if (d < bestD) { bestD = d; best = q; }
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  bot(b: KitBot): string | null {
    const s = this.sides.npc;
    const t = b.target;
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);

    // Nyctophobia → jumpscare.
    if (this.npcFearScareReady(t)) { const c = cast(FEAR_ID.needle, t.x, t.y); if (c) return c; }
    const lurk = this.npcFearLurkSpot(t);
    if (lurk) b.moveToward(lurk.x, lurk.y, 6);

    // Spectrophobia → stab: the click is the pincer while it is out.
    if (this.now < s.pincerUntil) {
      if (!lurk && b.dist > STAB_RANGE * 0.8) b.moveToward(t.x, t.y, STAB_RANGE * 0.7);
      if (b.dist < STAB_RANGE + this.bodyR(t)) { const c = cast(FEAR_ID.needle, t.x, t.y); if (c) return c; }
    }

    if (!b.skipSpecials) {
      // Claustrophobia → Nyctophobia.
      const smoke = this.npcFearSmokeCage(t);
      if (smoke) { const c = cast(FEAR_ID.dark, smoke.x, smoke.y); if (c) return c; }
      // Fear → Agoraphobia: they are already scared, and every hit while it runs shakes the heart.
      if (this.fearOf(t) >= 35 || t.hp < t.maxHp * 0.45) { const c = cast(FEAR_ID.agora); if (c) return c; }
      if (b.dist < CAGE_RANGE * 0.75) { const c = cast(FEAR_ID.cage, t.x, t.y); if (c) return c; }
      if (b.dist < 210) { const c = cast(FEAR_ID.pincer); if (c) return c; }
      if (b.dist < DARK_RANGE * 0.8 && !s.cage) { const c = cast(FEAR_ID.dark, t.x, t.y); if (c) return c; }
    }

    // Teeth: pick ours up when nothing better is on.
    const tooth = lurk ? null : this.npcFearToothSpot();
    if (tooth) b.moveToward(tooth.x, tooth.y, 4);

    if (this.now >= s.pincerUntil && b.dist < NEEDLE_RANGE) return cast(FEAR_ID.needle);
    return null;
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────

  reset(): void {
    // `reset()` runs before the new fighters exist: plain fields only on whatever is still here.
    this.sides = { player: makeSide(), npc: makeSide() };
    this.victims.clear();
    this.floorTeeth = [];
    this.splats = [];
    this.me = null;
    this.scareShow = null;
    this.npcYankUntil = 0;
    this.barMode = '';
    this.vizT = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    for (const g of [this.groundGfx, this.airGfx, this.veilGfx, this.topGfx, this.screenGfx, this.darkHoles]) g?.destroy();
    this.groundGfx = this.airGfx = this.veilGfx = this.topGfx = this.screenGfx = this.darkHoles = null;
    this.darkRect?.destroy(); this.darkRect = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(8.4);
    if (!this.veilGfx) this.veilGfx = scene.add.graphics().setDepth(8.8);
    if (!this.topGfx) this.topGfx = scene.add.graphics().setDepth(41);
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
    if (this.me || this.scareShow || this.victims.size || this.floorTeeth.length || this.playerAvatar || this.npcAvatar) return false;
    return !BOTH.some((o) => { const s = this.side(o); return s.needles.length || s.cage || s.dark || s.agora || s.drips.length; });
  }

  /** Which way everybody is looking: the cursor for the human, the way it is walking for a bot. */
  private updateFacing(): void {
    const { player, npc, scene } = this.api;
    if (this.alive(player) && this.isFear('player')) {
      const ptr = scene.input.activePointer;
      player.facingAngle = Math.atan2(ptr.worldY - player.y, ptr.worldX - player.x);
    }
    if (this.alive(npc) && !npc.netGhost && this.isFear('npc')) {
      const v = (npc.body as Body | null)?.velocity;
      if (v && Math.hypot(v.x, v.y) > 12) npc.facingAngle = Math.atan2(v.y, v.x);
    }
  }

  /** Black goo where it walks. */
  private updateDrips(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const now = this.now;
    while (s.drips.length && now - s.drips[0].born >= DRIP_MS) s.drips.shift();
    if (now < s.dripAt) return;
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
    this.vizT += delta / 1000;
    this.updateFacing();

    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!this.isFear(owner) || !this.alive(f)) {
        // The shadow is gone, and so is everything it was holding up.
        s.needles = [];
        s.cage = null;
        s.dark = null;
        s.agora = null;
        s.pincerUntil = 0;
        s.stab = null;
        while (s.drips.length && this.now - s.drips[0].born >= DRIP_MS) s.drips.shift();
        continue;
      }
      this.updateNeedles(owner, delta);
      this.updateCage(owner, delta);
      this.updateDark(owner, delta);
      this.updateAgora(owner, delta);
      this.updateDrips(owner);
      this.updateTeeth(owner);
      if (s.stab && this.now - s.stab.at > STAB_MS) s.stab = null;
    }
    this.updateVictims(delta);
    this.updateMyHeart(delta);
    this.relayFear();
    this.relabelBars();
    this.paint();
    this.paintScreen();
    this.updateAvatars(delta);
  }

  // ── Painting ───────────────────────────────────────────────────────────

  private paint(): void {
    const ground = this.groundGfx!;
    const air = this.airGfx!;
    const veil = this.veilGfx!;
    const top = this.topGfx!;
    for (const g of [ground, air, veil, top]) g.clear();
    const t = this.vizT;
    const now = this.now;
    const me = this.api.player;

    while (this.splats.length && now - this.splats[0].born >= SPLAT_MS) this.splats.shift();
    for (const p of this.splats) drawBloodSplat(ground, this.col(p.by), p.x, p.y, p.r, p.seed, (now - p.born) / SPLAT_MS);
    for (const q of this.floorTeeth) drawTooth(ground, this.col(q.by), q.x, q.y, q.rot, t, Math.min(1, (now - q.born) / 200));

    for (const owner of BOTH) {
      const s = this.side(owner);
      const tint = this.col(owner);
      const f = this.fighter(owner);
      for (const d of s.drips) drawGooDrip(ground, tint, d.x, d.y, d.r, d.seed, (now - d.born) / DRIP_MS);

      if (s.cage) {
        const c = s.cage;
        const k = (now - c.start) / CAGE_MS;
        const drop = Phaser.Math.Clamp((now - c.start) / CAGE_DROP_MS, 0, 1);
        const fade = Math.min(1, (CAGE_MS - (now - c.start)) / 250);
        drawCage(ground, air, tint, c.x, c.y, this.cageR(c), t, k, drop, fade);
      }

      if (this.alive(f)) {
        const mx = f.x + Math.cos(f.facingAngle) * 3.5;
        const my = f.y + 3;
        for (const n of s.needles) {
          const tailX = n.x - Math.cos(n.ang) * 30;
          const tailY = n.y - Math.sin(n.ang) * 30;
          const slack = n.stuck ? Math.max(0, 1 - (now - n.stuckAt) / RIP_MS) : 0.15;
          drawThread(air, tint, mx, my, tailX, tailY, slack, t, 0.9);
          drawNeedle(air, tint, n.x, n.y, n.ang, 1, n.stuck ? 1 : 0);
        }
      }

      const d = s.dark;
      if (d) {
        if (now < d.landAt) {
          const k = (now - d.thrownAt) / DARK_FLY_MS;
          const gx = d.fromX + (d.x - d.fromX) * k;
          const gy = d.fromY + (d.y - d.fromY) * k - Math.sin(Math.PI * k) * 60;
          drawSmokeGrenade(veil, tint, gx, gy, k * 14, t);
        } else {
          const life = this.darkLife(d);
          const r = this.darkR(d);
          // Thin enough over its owner's own screen to fight in; thick for anyone else.
          const mine = this.isMine(owner);
          drawDarkCloud(veil, tint, d.x, d.y, r, t, d.seed, life * (mine ? 0.38 : 0.92));
          const foe = this.nearestTarget(owner, d.x, d.y);
          drawCloudEyes(veil, tint, d.x, d.y, r, t, d.seed, life, foe?.x ?? d.x, foe?.y ?? d.y);
        }
      }
      if (this.alive(f) && this.isFear(owner) && this.inDarkOf(owner, f)) drawCloaked(veil, tint, f.x, f.y, t, 7);

      if (s.agora) {
        const k = Math.min(1, (now - s.agora.start) / 500, (s.agora.until - now) / 400);
        const foe = this.nearestTarget(owner);
        const { width: W, height: H } = this.api;
        drawWatchers(top, tint, 0, 0, W, H, foe?.x ?? W / 2, foe?.y ?? H / 2, t, k);
      }
    }

    for (const [f, v] of this.victims) {
      if (!this.alive(f) || f.forceInvisible) continue;
      const tint = this.col(v.by);
      const r = this.bodyR(f);
      if (v.shade) {
        const sh = v.shade;
        const a = Math.min(1, (now - sh.born) / 400, (sh.until - now) / 400);
        drawShade(air, tint, sh.x, sh.y, r, t, sh.look, a * 0.8, sh.seed);
      }
      if (now < v.bleedUntil) drawBleeding(air, tint, f.x, f.y, r, t, v.seed, Math.min(1, (v.bleedUntil - now) / 600));
      // The Fear player's read on them: a small heart over the head, beating as theirs does.
      if (f !== me && v.fear >= 1 && this.isMine(v.by)) {
        drawHeart(air, tint, f.x, f.y - r - 18, 5 + 5 * (v.fear / FEAR_MAX), beatShape(v.phase), 0.95);
      }
      // Agoraphobia, on a body this screen does not play it for: a little ring over their head.
      if (f !== me && this.side(v.by).agora) {
        const out = v.heart ? Math.hypot(v.heart.x, v.heart.y) > RING_R : v.remoteOut;
        const hy = f.y - r - 40;
        drawHeartRing(air, tint, f.x, hy, 13, out ? 1 : 0, t, 0.9);
        const hx = v.heart ? (v.heart.x / RING_R) * 13 : 0;
        const hyy = v.heart ? (v.heart.y / RING_R) * 13 : out ? 18 : 0;
        drawHeart(air, tint, f.x + hx, hy + hyy, 4, beatShape(v.phase), 1);
      }
    }

    // This player's own heart, on the cursor, with the ring at the middle of the view.
    const m = this.me;
    if (m) {
      const { hx, hy, cx, cy } = this.myHeartSpot(m);
      const tint = this.col(m.by);
      drawHeartRing(top, tint, cx, cy, RING_R, m.out ? 1 : 0, t, 1);
      drawHeart(top, tint, hx, hy, 12, beatShape(this.victims.get(me)?.phase ?? 0), 1, Math.min(1, m.instab / INSTAB_CAP));
    }
  }

  /** Whether `owner` is this machine's own player. */
  private isMine(owner: Owner): boolean { return owner === 'player'; }

  /** Everything pinned to the glass: the dark around you, your heart, the thing in your face. */
  private paintScreen(): void {
    const g = this.screenGfx!;
    g.clear();
    const { width: W, height: H, scene } = this.api;
    const me = this.api.player;
    const now = this.now;
    const t = this.vizT;

    // The enemy's dark: you see a small circle around yourself and nothing else.
    const blind = this.isFear('npc') && !this.api.isInvasion && this.alive(me) && this.inDarkOf('npc', me);
    if (blind) {
      if (!this.darkRect) {
        this.darkRect = scene.add.rectangle(W / 2, H / 2, W * 1.4, H * 1.4, 0x020203, 0.97).setDepth(16);
        this.darkHoles = scene.make.graphics({}, false);
        const mask = this.darkHoles.createGeometryMask();
        mask.invertAlpha = true;
        this.darkRect.setMask(mask);
      }
      this.darkRect.setVisible(true);
      this.darkHoles!.clear();
      this.darkHoles!.fillStyle(0xffffff, 1);
      this.darkHoles!.fillCircle(me.x, me.y, VISION_R + Math.sin(t * 3) * 3);
    } else if (this.darkRect) {
      this.darkRect.setVisible(false);
    }

    // Extreme Fear: your own heart, when it is Fear you are fighting.
    const mine = this.victims.get(me);
    if (this.isFear('npc') && !this.api.isInvasion && this.alive(me)) {
      const fear = mine?.fear ?? 0;
      if (fear >= 55) drawVignette(g, 0, 0, W, H, ((fear - 55) / 45) * (0.45 + 0.15 * Math.sin(t * 5)), 0x000000);
      drawHeartHud(g, this.ncol, 52, H - 172, fear, mine?.phase ?? 0, t, 1);
    }

    if (this.scareShow) {
      const k = (now - this.scareShow.start) / SCARE_SHOW_MS;
      if (k >= 1) this.scareShow = null;
      else drawJumpscare(g, this.col(this.scareShow.by), 0, 0, W, H, k, t, this.scareShow.teeth);
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      let ang = f.facingAngle;
      if (owner === 'npc') {
        const t = this.nearestTarget('npc') ?? this.api.player;
        if (t) ang = Math.atan2(t.y - f.y, t.x - f.x);
      }
      av.setFacing(ang);
      av.setMastered(false);
      if (av instanceof FearAvatar) {
        av.setTeeth(s.teeth);
        av.setPincer(this.now < s.pincerUntil);
        av.setStab(s.stab?.ang ?? 0, s.stab ? Phaser.Math.Clamp((this.now - s.stab.at) / STAB_MS, 0, 1) : null);
      }
      // In its own dark it is only a cloud.
      const cloaked = this.inDarkOf(owner, f);
      av.update(delta, f.x, f.y, f.forceInvisible || cloaked ? 0 : f.alpha);
    }
  }
}

/** Fear's palette, for anything outside the kit that wants to match it. */
export const FEAR_PALETTE = FEAR;
