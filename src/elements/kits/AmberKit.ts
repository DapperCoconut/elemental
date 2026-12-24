import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import { GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  AmberAvatar, AmberColorFn, RuneKind,
  drawAmberCube, drawBackpack, drawBiteJaws, drawBoneDust, drawBrush, drawClawRakes, drawCollect, drawDigsite, drawDirtFleck,
  drawMoskeeter, drawPterodactyl, drawRaptor, drawRoar, drawRuneSack, drawSling, drawStegoTail, drawTRexArm,
  drawTRexSkull, drawTriceratops, drawWarnBand, RUNE_COLOR,
} from './AmberVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const AMBER_ELEMENT_ID = 'amber';
export const AMBER_ID = {
  sling: 'amber-sling',
  moskeeters: 'amber-moskeeters',
  summon: 'amber-summon',
  ponder: 'amber-ponder',
  king: 'amber-king',
};

const RUNE_KINDS: RuneKind[] = ['fly', 'terror', 'rush', 'spike'];
const RUNE_CODE: Record<RuneKind, string> = { fly: 'F', terror: 'T', rush: 'R', spike: 'S' };
const CODE_RUNE: Record<string, RuneKind> = { F: 'fly', T: 'terror', R: 'rush', S: 'spike' };

// ── Digsite (passive) ─────────────────────────────────────────────────────────
const SITE_INSET_X = 72;
const SITE_INSET_Y = 62;
const DIG_RANGE = 64;
/** Brush strokes to clear a site. */
const DIG_STROKES = 5;
/** Holding the click keeps brushing this often. */
const STROKE_MS = 260;
const SITE_REFILL_MS = 30000;
const MAX_RUNES = 6;
const COLLECT_MS = 1300;
const BOT_STROKE_MS = [520, 440, 360, 300, 260];

// ── Amber Sling (Click) ───────────────────────────────────────────────────────
const SLING_R = 30;
/** Radians of swing that take the charge from empty to full. */
const SLING_FULL_RAD = TAU * 1.5;
const SLING_DECAY = 0.22;
const SLING_DMG_MIN = 12;
const SLING_DMG_MAX = 36;
const SLING_SPEED_MIN = 560;
const SLING_SPEED_MAX = 940;
const SLING_LIFE_MS = 1300;
const BOT_SPIN_RATE = [0.55, 0.7, 0.85, 1.0, 1.15];
const BOT_RELEASE_AT = [0.3, 0.45, 0.6, 0.75, 0.85];
const AUTO_SPIN = 10;

// ── Moskeeters (E) ────────────────────────────────────────────────────────────
const MOSK_COUNT = 3;
const MOSK_FAN = 0.24;
const MOSK_SPEED = 380;
const MOSK_RANGE = 480;
const MOSK_LOCK = 70;
const MOSK_HOME_SPEED = 520;
const MOSK_BACK_SPEED = 480;
const MOSK_TICK_MS = 200;
const MOSK_TICKS = 5;
const MOSK_TICK_DMG = 3;
const MOSK_LIFE_MS = 7000;

// ── Summon (R) ────────────────────────────────────────────────────────────────
const SUMMON_GAP_MS = 450;
// Flying: the pterodactyl.
const PTERO_PASS_MS = 4600;
const PTERO_DIVE_MS = 720;
const PTERO_DIVE_GAP_MS = 650;
const PTERO_DMG = 18;
const PTERO_HIT_R = 40;
// Terror: the raptors.
const RAPTOR_COUNT = 4;
const RAPTOR_MS = 6000;
const RAPTOR_RING_FROM = 280;
const RAPTOR_RING_TO = 85;
const RAPTOR_SPEED = 300;
const RAPTOR_CONTACT = 30;
const RAPTOR_DPS = 14;
const RAPTOR_TICK_MS = 250;
const RAPTOR_LUNGE_MS = 380;
// Rushing: the triceratops.
const TRIKE_WARN_MS = 850;
const TRIKE_SPEED = 1250;
const TRIKE_DMG = 38;
const TRIKE_KNOCK = 140;
/** The skull spans this many frame units, frill to beak and frill top to ground. */
const TRIKE_UNITS = 220;
// Spiked: the stegosaurus tail.
const STEGO_STABS = 3;
const STEGO_WARN_MS = 520;
const STEGO_THRUST_MS = 150;
const STEGO_HOLD_MS = 220;
const STEGO_BACK_MS = 330;
const STEGO_DMG = 24;
const STEGO_BAND = 30;
const STEGO_REACH = 0.8;

// ── Ponder (F) ────────────────────────────────────────────────────────────────
const PONDER_MS = 7000;
const PONDER_STACK_CAP = 3;
const FLY_SPEED_PER = 0.15;
const TERROR_DMG_PER = 0.15;
const RUSH_CD_PER = 0.12;
const SPIKE_DR_PER = 0.12;
const SPIKE_THORNS_PER = 0.2;

// ── King Rune (Q) ─────────────────────────────────────────────────────────────
const KING_SCALE = 2.1;
const KING_DESCEND_MS = 700;
const KING_ROAR_AT = 800;
const KING_ROAR_MS = 1000;
const ROAR_SLOW = 0.55;
const ROAR_SLOW_MS = 4000;
const SWIPE_AT = [1700, 2300];
const SWIPE_WARN_MS = 420;
const SWIPE_R = 95;
const SWIPE_DMG = 20;
const BITE_WARN_AT = 2900;
const BITE_SHUT_AT = 3800;
const BITE_CLOSE_MS = 180;
const BITE_W = 300;
const BITE_DMG = 55;
const KING_LEAVE_AT = 4600;
const KING_END_AT = 5300;

// Focuses
/** Excavator: quick digs, quick refills, and a rune kept back. */
const EXCAVATOR_STROKES = 3;
const EXCAVATOR_REFILL_MS = 18000;
const EXCAVATOR_SLING = 0.7;
/** Trebuchet: a full swing sets its victim in amber. */
const TREBUCHET_RAD = TAU;
const TREBUCHET_AT = 0.8;
const TREBUCHET_HOLD_MS = 800;
const TREBUCHET_STROKES = 8;
/** Bloodsucker: more drones, and a second trip. */
const SUCKER_COUNT = 4;
const SUCKER_TICK_DMG = 2;
const SUCKER_SLING = 0.65;

interface Site { ready: boolean; refillAt: number; prog: Record<Owner, number>; seed: number }

interface Cube { owner: Owner; x: number; y: number; vx: number; vy: number; dmg: number; size: number; dieAt: number; spin: number; preserves: boolean }

interface Mosk {
  owner: Owner;
  x: number; y: number; ang: number;
  phase: 'out' | 'latch' | 'back';
  target: Fighter | null;
  travelled: number;
  drained: number;
  ticks: number;
  tickAt: number;
  born: number;
  seed: number;
  /** Bloodsucker: on its second trip. */
  again: boolean;
}

interface Ptero { owner: Owner; x: number; y: number; dir: number; cruiseY: number; speed: number; diveAt: number; fromX: number; fromY: number; toX: number; toY: number; hit: boolean; nextDiveAt: number; born: number }
interface Raptor { x: number; y: number; slot: number; dir: number; run: number; lungeAt: number; nextLungeAt: number }
interface Pack { owner: Owner; target: Fighter | null; born: number; raptors: Raptor[]; tickAt: Map<Fighter, number> }
interface Trike { owner: Owner; top: boolean; dir: number; born: number; x: number; y: number; scale: number; run: number; hit: Set<Fighter>; charging: boolean }
interface Stego { owner: Owner; edgeX: number; dir: number; stab: number; phaseAt: number; y: number; scale: number; hit: Set<Fighter>; struck: boolean }
interface SummonOrder { owner: Owner; kind: RuneKind; at: number }

interface Swipe { x: number; y: number; at: number; done: boolean; side: number }
interface King { owner: Owner; born: number; x: number; swipes: Swipe[]; biteX: number; biteAimed: boolean; roared: boolean; bitten: boolean }

interface Knock { f: Fighter; vx: number; vy: number; until: number }
interface Puff { x: number; y: number; r: number; born: number; seed: number }
interface Fleck { x: number; y: number; vx: number; vy: number; born: number }

interface Side {
  runes: RuneKind[];
  runePopAt: number;
  collect: { kind: RuneKind; at: number } | null;
  nextStrokeAt: number;
  brushAt: number;
  brushSite: number;
  // Sling.
  wind: boolean;
  windAuto: boolean;
  windAt: number;
  pouchAng: number;
  charge: number;
  // Ponder.
  ponderUntil: number;
  buff: Record<RuneKind, number>;
  // King Rune.
  roarSlowUntil: number;
  prevHp: number;
}

const makeSide = (): Side => ({
  runes: [], runePopAt: 0, collect: null, nextStrokeAt: 0, brushAt: 0, brushSite: -1,
  wind: false, windAuto: false, windAt: 0, pouchAng: 0, charge: 0,
  ponderUntil: 0, buff: { fly: 0, terror: 0, rush: 0, spike: 0 },
  roarSlowUntil: 0, prevHp: -1,
});

/**
 * Amber — a paleontologist. See `src/elements/amber.ts`.
 *
 * - **Digsite** — four digsites at the arena corners. Clicking at one brushes it (5 strokes, or
 *   hold); a cleared site gives a random rune (Flying / Terror / Rushing / Spiked, up to 6 in the
 *   sack) with a held-aloft fanfare, then refills in 14s. Both sides share the sites.
 * - **Amber Sling** — hold the click and swing the mouse round: the swing charges the shot.
 * - **Moskeeters** — three drones that lock onto anyone near, drain, then fly home to heal.
 * - **Summon** — every rune in the sack becomes a bone dinosaur.
 * - **Ponder** — buffs from the runes held, without spending them.
 * - **King Rune** — a T-Rex skull: roar (slow), two swipes, a bite the height of the arena.
 *
 * Damage, digging and rune rolls happen only on the owner's sim. Online the casts replay;
 * `amb-rn:<codes>` (the sack), `amb-dug:<site>:<code>`, `amb-wu` (sling wind-up),
 * `amb-ch:<n>` (its charge, before the cast), `amb-sm:<codes>` (what Summon raised) and
 * `amb-kn:<dx>:<dy>` (knock the receiver) are relayed. The roar's slow is written by each sim
 * on the bodies it owns (`Fighter.amberSlowMult`); Ponder writes `amberIncomingMult` /
 * `amberCooldownMult` on the pondering body. Invasion: `api.enemies`.
 */
/** The kit's one arena extra: where the backpack sits, under the top health bar. */
export interface AmberExtras { stripTop: () => number }

export class AmberKit implements KitModule {
  readonly id = AMBER_ELEMENT_ID;
  private api: KitArenaApi & AmberExtras;
  private readonly pcol: AmberColorFn;
  private readonly ncol: AmberColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private skyGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private sites: Site[] = [];
  private cubes: Cube[] = [];
  private mosks: Mosk[] = [];
  private pteros: Ptero[] = [];
  private packs: Pack[] = [];
  private trikes: Trike[] = [];
  private stegos: Stego[] = [];
  private orders: SummonOrder[] = [];
  private kings: King[] = [];
  private knocks: Knock[] = [];
  private puffs: Puff[] = [];
  /** Trebuchet: bodies set in amber. */
  private encased = new Map<Fighter, { until: number; by: Owner }>();
  private flecks: Fleck[] = [];
  /** Bodies whose amber fields we wrote, so they can be put back. */
  private slowed = new Set<Fighter>();
  private buffed = new Set<Fighter>();
  private t = 0;

  // Input.
  private leftWasDown = false;
  private digging = false;

  constructor(api: KitArenaApi & AmberExtras) {
    this.api = api;
    this.pcol = (base) => this.tint('player', base);
    this.ncol = (base) => this.tint('npc', base);
    this.sites = this.freshSites();
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): AmberColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private focus(owner: Owner, name: 'excavator' | 'trebuchet' | 'bloodsucker'): boolean {
    return this.api.hasFocus(owner, `amber-${name}`);
  }
  private digStrokes(owner: Owner): number {
    return this.focus(owner, 'excavator') ? EXCAVATOR_STROKES : this.focus(owner, 'trebuchet') ? TREBUCHET_STROKES : DIG_STROKES;
  }
  private slingMult(owner: Owner): number {
    return this.focus(owner, 'excavator') ? EXCAVATOR_SLING : this.focus(owner, 'bloodsucker') ? SUCKER_SLING : 1;
  }
  private slingRad(owner: Owner): number { return this.focus(owner, 'trebuchet') ? TREBUCHET_RAD : SLING_FULL_RAD; }
  private moskDmg(owner: Owner): number { return this.focus(owner, 'bloodsucker') ? SUCKER_TICK_DMG : MOSK_TICK_DMG; }
  /** A rune's colour says which rune it is, so a focus leaves those alone. */
  private tint(owner: Owner, base: number): number {
    const rune = RUNE_KINDS.some((k) => RUNE_COLOR[k] === base);
    return rune && (this.focus(owner, 'excavator') || this.focus(owner, 'trebuchet') || this.focus(owner, 'bloodsucker')) ? base : this.api.color(owner, base);
  }

  private isAmber(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === AMBER_ELEMENT_ID : this.api.npcElementId === AMBER_ELEMENT_ID;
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

  private nearestTarget(owner: Owner, x?: number, y?: number): Fighter | null {
    const f = this.fighter(owner);
    const px = x ?? f.x;
    const py = y ?? f.y;
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - px, t.y - py);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof AmberAvatar) av.flare = 1;
  }

  private shake(ms: number, k: number): void { this.api.scene.cameras.main.shake(ms, k); }

  /** Where `owner` is aiming: the cursor for the local player, the nearest enemy otherwise. */
  private aimPoint(owner: Owner): { x: number; y: number } {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return { x: p.worldX, y: p.worldY };
    }
    const t = this.nearestTarget(owner);
    return t ? { x: t.x, y: t.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    const p = this.aimPoint(owner);
    return Math.atan2(p.y - f.y, p.x - f.x);
  }

  private handSpot(owner: Owner): { x: number; y: number } {
    const av = this.avatar(owner);
    if (av) {
      const h = av.handPos(1);
      if (Number.isFinite(h.x) && (h.x !== 0 || h.y !== 0)) return { x: h.x, y: h.y };
    }
    const f = this.fighter(owner);
    return { x: f.x + 14, y: f.y + 4 };
  }

  private outOfBounds(x: number, y: number, pad: number): boolean {
    const b = this.api.bounds;
    return x < b.left - pad || x > b.right + pad || y < b.top - pad || y > b.bottom + pad;
  }

  private clampToArena(x: number, y: number, pad = 24): { x: number; y: number } {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const ex = bx - ax;
    const ey = by - ay;
    const len2 = ex * ex + ey * ey;
    const u = len2 > 0 ? Phaser.Math.Clamp(((px - ax) * ex + (py - ay) * ey) / len2, 0, 1) : 0;
    return Math.hypot(px - (ax + ex * u), py - (ay + ey * u));
  }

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

  /** Ponder's Terror: everything this side deals, scaled. */
  private dmgMult(owner: Owner): number {
    const s = this.side(owner);
    return s.ponderUntil > this.now ? 1 + TERROR_DMG_PER * s.buff.terror : 1;
  }

  /** Every Amber hit goes through here — and only on the sim that decides it. */
  private hurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number): number {
    if (!this.simulates(owner) || !this.alive(t) || dmg <= 0) return 0;
    t.lastIncomingDamage = 0;
    t.takeDamage(Math.max(1, Math.round(dmg * this.dmgMult(owner))), { source: this.fighter(owner), sourceX: x, sourceY: y });
    return Math.max(0, t.lastIncomingDamage);
  }

  private puff(x: number, y: number, r: number): void {
    this.puffs.push({ x, y, r, born: this.now, seed: Math.random() * 6 });
  }

  private knock(f: Fighter, dx: number, dy: number, by: Owner, ms = 280): void {
    if (f.netGhost) {
      if (f === this.api.npc) this.relay(by, `amb-kn:${Math.round(dx)}:${Math.round(dy)}`);
      return;
    }
    const sec = ms / 1000;
    this.knocks = this.knocks.filter((k) => k.f !== f);
    this.knocks.push({ f, vx: dx / sec, vy: dy / sec, until: this.now + ms });
  }

  private updateKnocks(dt: number): void {
    const now = this.now;
    this.knocks = this.knocks.filter((k) => now < k.until && this.alive(k.f));
    for (const k of this.knocks) {
      this.hold(k.f, 80);
      this.place(k.f, k.f.x + k.vx * dt, k.f.y + k.vy * dt);
    }
  }

  // ── Runes ──────────────────────────────────────────────────────────────────

  runesOf(owner: Owner): readonly RuneKind[] { return this.side(owner).runes; }

  private countOf(owner: Owner, kind: RuneKind): number {
    return this.side(owner).runes.filter((r) => r === kind).length;
  }

  private setRunes(owner: Owner, runes: RuneKind[]): void {
    const s = this.side(owner);
    s.runes = runes.slice(0, MAX_RUNES);
    s.runePopAt = this.now;
    this.relay(owner, `amb-rn:${s.runes.map((r) => RUNE_CODE[r]).join('')}`);
  }

  // ── Passive: Digsite ───────────────────────────────────────────────────────

  private freshSites(): Site[] {
    return [0, 1, 2, 3].map((i) => ({ ready: true, refillAt: 0, prog: { player: 0, npc: 0 }, seed: i * 1.7 + 0.4 }));
  }

  /** Where site `i` sits: the four corners, inset. */
  sitePos(i: number): { x: number; y: number } {
    const b = this.api.bounds;
    const x = i % 2 === 0 ? b.left + SITE_INSET_X : b.right - SITE_INSET_X;
    const y = i < 2 ? b.top + SITE_INSET_Y : b.bottom - SITE_INSET_Y;
    return { x, y };
  }

  /** The ready site `owner` is standing at, or -1. Side-effect free. */
  siteAt(owner: Owner): number {
    const f = this.fighter(owner);
    if (!this.alive(f) || this.side(owner).runes.length >= MAX_RUNES) return -1;
    let best = -1;
    let bd = DIG_RANGE;
    this.sites.forEach((s, i) => {
      if (!s.ready) return;
      const p = this.sitePos(i);
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      if (d <= bd) { bd = d; best = i; }
    });
    return best;
  }

  /** The nearest ready site to `owner`, for the bot. Side-effect free. */
  private nearestReadySite(owner: Owner): number {
    const f = this.fighter(owner);
    let best = -1;
    let bd = Infinity;
    this.sites.forEach((s, i) => {
      if (!s.ready) return;
      const p = this.sitePos(i);
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  /** One brush stroke at site `i`. The stroke that clears it rolls the rune. */
  private stroke(owner: Owner, i: number): void {
    const site = this.sites[i];
    if (!site?.ready) return;
    const s = this.side(owner);
    const p = this.sitePos(i);
    s.brushAt = this.now;
    s.brushSite = i;
    this.avatar(owner)?.play('sweep', Math.atan2(p.y - this.fighter(owner).y, p.x - this.fighter(owner).x), 240);
    this.sfx(owner, 'burrow', p.x, 1.4 + Math.random() * 0.2, 0.32);
    for (let k = 0; k < 4; k++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      this.flecks.push({ x: p.x + (Math.random() - 0.5) * 20, y: p.y, vx: Math.cos(a) * 70, vy: Math.sin(a) * 90 - 30, born: this.now });
    }
    if (!this.simulates(owner)) return;
    site.prog[owner] = Math.min(1, site.prog[owner] + 1 / this.digStrokes(owner));
    if (site.prog[owner] >= 0.999) {
      const kind = RUNE_KINDS[Math.floor(Math.random() * RUNE_KINDS.length)];
      this.dug(owner, i, kind);
      this.setRunes(owner, [...s.runes, kind]);
      this.relay(owner, `amb-dug:${i}:${RUNE_CODE[kind]}`);
    }
  }

  /** Site `i` is cleared by `owner`: it starts refilling and the rune is held aloft. */
  private dug(owner: Owner, i: number, kind: RuneKind): void {
    const site = this.sites[i];
    if (!site) return;
    site.ready = false;
    site.refillAt = this.now + (this.focus(owner, 'excavator') ? EXCAVATOR_REFILL_MS : SITE_REFILL_MS);
    site.prog = { player: 0, npc: 0 };
    const s = this.side(owner);
    s.collect = { kind, at: this.now };
    const f = this.fighter(owner);
    this.avatar(owner)?.play('raise', -Math.PI / 2, COLLECT_MS - 200);
    this.flare(owner);
    this.sfx(owner, 'achievement', f.x, 1.1, owner === 'player' ? 0.55 : 0.35);
    this.sfx(owner, 'sparkle', f.x, 1.2, 0.4);
  }

  private updateSites(): void {
    const now = this.now;
    for (const site of this.sites) {
      if (!site.ready && now >= site.refillAt) {
        site.ready = true;
        site.prog = { player: 0, npc: 0 };
      }
    }
  }

  // ── Click: Amber Sling ─────────────────────────────────────────────────────

  slingCharge(owner: Owner): number { return this.side(owner).charge; }
  winding(owner: Owner): boolean { return this.side(owner).wind; }

  /** Code's Force Quit: a sling being whirled drops its charge. */
  cancelCharges(f: Fighter): string[] {
    const owner: Owner | null = f === this.api.player ? 'player' : f === this.api.npc ? 'npc' : null;
    if (!owner || !this.side(owner).wind) return [];
    const s = this.side(owner);
    s.wind = false;
    s.charge = 0;
    return ['Sling'];
  }

  private startWind(owner: Owner, auto: boolean): void {
    const s = this.side(owner);
    s.wind = true;
    s.windAuto = auto;
    s.windAt = this.now;
    s.charge = 0;
    s.pouchAng = this.aimOf(owner) + Math.PI;
  }

  /** The whirl: the pouch follows the cursor round the slinger; every radian swung is charge. */
  private updateWind(owner: Owner, dt: number): void {
    const s = this.side(owner);
    if (!s.wind) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) { s.wind = false; return; }
    let swung = 0;
    if (s.windAuto) {
      swung = AUTO_SPIN * dt;
      s.pouchAng += swung;
      if (this.simulates(owner)) {
        const lvl = Phaser.Math.Clamp(Math.round(this.api.npcLevel), 0, BOT_SPIN_RATE.length - 1);
        s.charge = Math.min(1, s.charge + BOT_SPIN_RATE[lvl] * (SLING_FULL_RAD / this.slingRad(owner)) * dt);
      } else s.charge = Math.min(1, s.charge + 0.8 * dt);
    } else {
      const want = this.aimOf(owner);
      swung = Math.abs(Phaser.Math.Angle.Wrap(want - s.pouchAng));
      s.pouchAng = want;
      s.charge = Math.min(1, Math.max(0, s.charge + swung / this.slingRad(owner) - SLING_DECAY * dt));
    }
    if (swung > 0.25 && Math.floor(this.t * 4) !== Math.floor((this.t - dt) * 4)) {
      this.sfx(owner, 'whoosh', f.x, 1.6 + s.charge * 0.6, 0.12 + s.charge * 0.18);
    }
  }

  private pouchPos(owner: Owner): { x: number; y: number } {
    const f = this.fighter(owner);
    const s = this.side(owner);
    return { x: f.x + Math.cos(s.pouchAng) * SLING_R, y: f.y + Math.sin(s.pouchAng) * SLING_R };
  }

  doSling(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const charge = Phaser.Math.Clamp(s.charge, 0, 1);
    const from = s.wind ? this.pouchPos(owner) : this.handSpot(owner);
    const ang = Math.atan2(ty - from.y, tx - from.x);
    const speed = SLING_SPEED_MIN + (SLING_SPEED_MAX - SLING_SPEED_MIN) * charge;
    this.cubes.push({
      owner, x: from.x, y: from.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      dmg: (SLING_DMG_MIN + (SLING_DMG_MAX - SLING_DMG_MIN) * charge) * this.slingMult(owner), size: 5 + charge * 3,
      dieAt: this.now + SLING_LIFE_MS, spin: Math.random() * TAU, preserves: this.focus(owner, 'trebuchet') && charge >= TREBUCHET_AT,
    });
    s.wind = false;
    s.windAuto = false;
    s.charge = 0;
    this.avatar(owner)?.play('punch', ang, 240);
    if (charge > 0.6) this.flare(owner);
    this.sfx(owner, 'rock-throw', f.x, 1.25 - charge * 0.3, 0.45);
  }

  /** Trebuchet: `t` is set in amber. A replica is told to hold itself (`amb-hd`). */
  private encase(owner: Owner, t: Fighter, ms: number): void {
    if (t.unstoppable) return;
    this.encased.set(t, { until: this.now + ms, by: owner });
    this.sfx(owner, 'crystal-chime', t.x, 0.6, 0.5);
    if (!t.netGhost) this.knock(t, 0, 0, owner, ms);
    else if (t === this.api.npc) this.relay(owner, `amb-hd:${ms}`);
  }

  private updateCubes(dt: number): void {
    const now = this.now;
    for (let i = this.cubes.length - 1; i >= 0; i--) {
      const c = this.cubes[i];
      const px = c.x;
      const py = c.y;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.spin += dt * 9;
      let gone = now >= c.dieAt || this.outOfBounds(c.x, c.y, 20);
      if (!gone) {
        for (const t of this.targetsOf(c.owner)) {
          if (this.segDist(t.x, t.y, px, py, c.x, c.y) > this.bodyR(t) + c.size) continue;
          this.hurt(c.owner, t, c.dmg, c.x, c.y);
          if (c.preserves && this.simulates(c.owner) && this.alive(t)) this.encase(c.owner, t, TREBUCHET_HOLD_MS);
          this.sfx(c.owner, c.dmg > 26 ? 'hit-heavy' : 'hit-medium', t.x, 1.1, 0.4);
          this.puff(c.x, c.y, 10 + c.size);
          gone = true;
          break;
        }
      }
      if (gone) this.cubes.splice(i, 1);
    }
  }

  // ── E: Moskeeters ──────────────────────────────────────────────────────────

  doMoskeeters(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const count = this.focus(owner, 'bloodsucker') ? SUCKER_COUNT : MOSK_COUNT;
    for (let i = 0; i < count; i++) {
      const a = ang + (i - (count - 1) / 2) * MOSK_FAN;
      this.mosks.push({
        owner, x: f.x + Math.cos(a) * 16, y: f.y + Math.sin(a) * 16, ang: a, phase: 'out', target: null,
        travelled: 0, drained: 0, ticks: 0, tickAt: 0, born: this.now, seed: Math.random() * 10, again: false,
      });
    }
    this.avatar(owner)?.play('clap', ang, 300);
    this.sfx(owner, 'drone-buzz', f.x, 1.6, 0.45);
  }

  private steer(m: Mosk, tx: number, ty: number, speed: number, dt: number, turn = 9): void {
    const want = Math.atan2(ty - m.y, tx - m.x);
    m.ang += Phaser.Math.Angle.Wrap(want - m.ang) * Math.min(1, dt * turn);
    m.x += Math.cos(m.ang) * speed * dt;
    m.y += Math.sin(m.ang) * speed * dt;
  }

  private updateMosks(dt: number): void {
    const now = this.now;
    for (let i = this.mosks.length - 1; i >= 0; i--) {
      const m = this.mosks[i];
      const home = this.fighter(m.owner);
      if (!this.alive(home) || now - m.born > MOSK_LIFE_MS) { this.mosks.splice(i, 1); continue; }
      if (m.phase === 'out') {
        if (!m.target) {
          // Anyone close enough is locked onto.
          for (const t of this.targetsOf(m.owner)) {
            if (Math.hypot(t.x - m.x, t.y - m.y) <= MOSK_LOCK + this.bodyR(t)) { m.target = t; break; }
          }
        }
        if (m.target && this.alive(m.target)) {
          this.steer(m, m.target.x, m.target.y, MOSK_HOME_SPEED, dt, 12);
          if (Math.hypot(m.target.x - m.x, m.target.y - m.y) <= this.bodyR(m.target)) {
            m.phase = 'latch';
            m.tickAt = now + MOSK_TICK_MS;
            this.sfx(m.owner, 'stab', m.x, 1.8, 0.25);
          }
        } else {
          m.target = null;
          m.x += Math.cos(m.ang) * MOSK_SPEED * dt;
          m.y += Math.sin(m.ang) * MOSK_SPEED * dt;
          m.travelled += MOSK_SPEED * dt;
          if (m.travelled >= MOSK_RANGE || this.outOfBounds(m.x, m.y, 10)) m.phase = 'back';
        }
      } else if (m.phase === 'latch') {
        const t = m.target;
        if (!this.alive(t)) { m.phase = 'back'; continue; }
        // Clinging on, needle in, drinking.
        const a = m.seed;
        m.x = t.x + Math.cos(a) * this.bodyR(t) * 0.8;
        m.y = t.y + Math.sin(a) * this.bodyR(t) * 0.8;
        m.ang = Math.atan2(t.y - m.y, t.x - m.x);
        if (now >= m.tickAt) {
          m.tickAt = now + MOSK_TICK_MS;
          m.ticks++;
          if (this.simulates(m.owner)) m.drained += this.hurt(m.owner, t, this.moskDmg(m.owner) * graftDamageMult(m), m.x, m.y);
          else m.drained += this.moskDmg(m.owner);
          if (m.ticks >= MOSK_TICKS) { m.phase = 'back'; this.sfx(m.owner, 'drone-buzz', m.x, 2, 0.2); }
        }
      } else {
        this.steer(m, home.x, home.y, MOSK_BACK_SPEED, dt, 10);
        if (Math.hypot(home.x - m.x, home.y - m.y) < this.bodyR(home)) {
          if (m.drained > 0 && this.simulates(m.owner)) home.heal(m.drained);
          const next = m.drained > 0 && !m.again && this.focus(m.owner, 'bloodsucker') ? this.nearestTarget(m.owner, m.x, m.y) : null;
          if (next) {
            // Bloodsucker: emptied, and straight back out.
            Object.assign(m, { phase: 'out', target: null, travelled: 0, drained: 0, ticks: 0, born: now, again: true });
            m.ang = Math.atan2(next.y - m.y, next.x - m.x);
            continue;
          }
          this.mosks.splice(i, 1);
        }
      }
    }
  }

  // ── R: Summon ──────────────────────────────────────────────────────────────

  canSummon(owner: Owner): boolean { return this.side(owner).runes.length > 0; }

  doSummon(owner: Owner): void {
    // The sim that holds the sack decides; the other is told with `amb-sm`.
    if (!this.simulates(owner)) return;
    const s = this.side(owner);
    if (!s.runes.length) return;
    const runes = s.runes.slice();
    // The sack goes out after the summon, which empties the other machine's copy.
    this.relay(owner, `amb-sm:${runes.map((r) => RUNE_CODE[r]).join('')}`);
    this.setRunes(owner, this.focus(owner, 'excavator') && runes.length >= 2 ? runes.slice(-1) : []);
    this.raise(owner, runes);
  }

  private raise(owner: Owner, runes: RuneKind[]): void {
    const f = this.fighter(owner);
    runes.forEach((kind, i) => this.orders.push({ owner, kind, at: this.now + i * SUMMON_GAP_MS }));
    this.avatar(owner)?.play('slam', this.aimOf(owner), 460);
    this.flare(owner);
    this.sfx(owner, 'bone', f.x, 0.7, 0.6);
    this.sfx(owner, 'quake', f.x, 1.2, 0.35);
  }

  private updateOrders(): void {
    const now = this.now;
    for (let i = this.orders.length - 1; i >= 0; i--) {
      const o = this.orders[i];
      if (now < o.at) continue;
      this.orders.splice(i, 1);
      if (!this.alive(this.fighter(o.owner))) continue;
      if (o.kind === 'fly') this.spawnPtero(o.owner);
      else if (o.kind === 'terror') this.spawnPack(o.owner);
      else if (o.kind === 'rush') this.spawnTrike(o.owner);
      else this.spawnStego(o.owner);
    }
  }

  private spawnPtero(owner: Owner): void {
    const b = this.api.bounds;
    const t = this.nearestTarget(owner);
    const fromLeft = (t?.x ?? b.centerX) > b.centerX;
    const dir = fromLeft ? 1 : -1;
    const cruiseY = b.top + 70;
    this.pteros.push({
      owner, x: fromLeft ? b.left - 110 : b.right + 110, y: cruiseY, dir, cruiseY,
      speed: (b.width + 220) / (PTERO_PASS_MS / 1000), diveAt: 0, fromX: 0, fromY: 0, toX: 0, toY: 0,
      hit: false, nextDiveAt: this.now + 500, born: this.now,
    });
    this.sfx(owner, 'wings', fromLeft ? b.left : b.right, 0.6, 0.6);
    this.sfx(owner, 'screech', fromLeft ? b.left : b.right, 0.7, 0.35);
  }

  private updatePteros(dt: number): void {
    const now = this.now;
    const b = this.api.bounds;
    for (let i = this.pteros.length - 1; i >= 0; i--) {
      const p = this.pteros[i];
      if (p.diveAt) {
        // A swooping dive: down to where they stood, then back up to the cruise line.
        const k = (now - p.diveAt) / PTERO_DIVE_MS;
        if (k >= 1) {
          p.diveAt = 0;
          p.nextDiveAt = now + PTERO_DIVE_GAP_MS;
        } else {
          const down = Math.sin(k * Math.PI);
          p.x = Phaser.Math.Linear(p.fromX, p.toX + p.dir * 70, k);
          p.y = p.cruiseY + (p.toY - p.cruiseY) * down;
          if (!p.hit && k > 0.35 && k < 0.65) {
            for (const t of this.targetsOf(p.owner)) {
              if (Math.hypot(t.x - p.x, t.y - p.y) > PTERO_HIT_R + this.bodyR(t)) continue;
              p.hit = true;
              this.hurt(p.owner, t, PTERO_DMG * graftDamageMult(p), p.x, p.y);
              this.sfx(p.owner, 'claw', t.x, 1, 0.5);
              this.shake(80, 0.003);
              break;
            }
          }
        }
        continue;
      }
      p.x += p.dir * p.speed * dt;
      p.y = p.cruiseY + Math.sin(this.t * 2 + i) * 6;
      if (now >= p.nextDiveAt && p.x > b.left && p.x < b.right) {
        for (const t of this.targetsOf(p.owner)) {
          if (Math.abs(t.x - (p.x + p.dir * 60)) > 70 || t.y < p.cruiseY + 40) continue;
          p.diveAt = now;
          p.fromX = p.x;
          p.fromY = p.y;
          p.toX = t.x;
          p.toY = t.y;
          p.hit = false;
          this.sfx(p.owner, 'screech', p.x, 0.9, 0.35);
          break;
        }
      }
      if ((p.dir > 0 && p.x > b.right + 130) || (p.dir < 0 && p.x < b.left - 130)) this.pteros.splice(i, 1);
    }
  }

  private spawnPack(owner: Owner): void {
    const b = this.api.bounds;
    const t = this.nearestTarget(owner);
    // They come in from the edges of the arena, one from each side.
    const starts = [
      { x: b.left - 30, y: b.centerY }, { x: b.right + 30, y: b.centerY },
      { x: b.centerX, y: b.top - 30 }, { x: b.centerX, y: b.bottom + 30 },
    ];
    const raptors: Raptor[] = [];
    for (let i = 0; i < RAPTOR_COUNT; i++) {
      const st = starts[i % starts.length];
      raptors.push({ x: st.x, y: st.y, slot: i, dir: st.x < b.centerX ? 1 : -1, run: Math.random() * TAU, lungeAt: 0, nextLungeAt: this.now + 900 + i * 400 });
    }
    this.packs.push({ owner, target: t, born: this.now, raptors, tickAt: new Map() });
    this.sfx(owner, 'screech', b.centerX, 1.3, 0.4);
  }

  private updatePacks(dt: number): void {
    const now = this.now;
    for (let i = this.packs.length - 1; i >= 0; i--) {
      const pk = this.packs[i];
      const age = now - pk.born;
      if (!this.alive(pk.target)) pk.target = this.nearestTarget(pk.owner);
      const tg = pk.target;
      const leaving = age > RAPTOR_MS || !tg;
      const ring = Phaser.Math.Linear(RAPTOR_RING_FROM, RAPTOR_RING_TO, Math.min(1, age / RAPTOR_MS));
      for (const r of pk.raptors) {
        let gx: number;
        let gy: number;
        if (leaving) {
          const b = this.api.bounds;
          gx = r.x < b.centerX ? b.left - 80 : b.right + 80;
          gy = r.y;
        } else {
          const a = this.t * 0.6 + r.slot * TAU / RAPTOR_COUNT;
          gx = tg!.x + Math.cos(a) * ring;
          gy = tg!.y + Math.sin(a) * ring * 0.8;
          // A lunge: one breaks the ring, snaps, and falls back.
          if (!r.lungeAt && now >= r.nextLungeAt) { r.lungeAt = now; this.sfx(pk.owner, 'claw', r.x, 1.3, 0.25); }
          if (r.lungeAt) {
            const k = (now - r.lungeAt) / RAPTOR_LUNGE_MS;
            if (k >= 1) { r.lungeAt = 0; r.nextLungeAt = now + 900 + Math.random() * 700; }
            else if (k < 0.55) { gx = tg!.x; gy = tg!.y; }
          }
        }
        const dx = gx - r.x;
        const dy = gy - r.y;
        const d = Math.hypot(dx, dy);
        const sp = (r.lungeAt ? RAPTOR_SPEED * 2.2 : RAPTOR_SPEED) * dt;
        if (d > 1) {
          r.x += (dx / d) * Math.min(d, sp);
          r.y += (dy / d) * Math.min(d, sp);
          if (Math.abs(dx) > 2) r.dir = dx > 0 ? 1 : -1;
          r.run += dt * 14;
        }
      }
      // Anyone the pack is on top of is being torn at.
      if (!leaving) {
        for (const t of this.targetsOf(pk.owner)) {
          const near = pk.raptors.some((r) => Math.hypot(r.x - t.x, r.y - t.y) <= RAPTOR_CONTACT + this.bodyR(t));
          if (!near || now < (pk.tickAt.get(t) ?? 0)) continue;
          pk.tickAt.set(t, now + RAPTOR_TICK_MS);
          this.hurt(pk.owner, t, RAPTOR_DPS * RAPTOR_TICK_MS / 1000 * graftDamageMult(pk), t.x, t.y);
        }
      }
      const b = this.api.bounds;
      if (leaving && pk.raptors.every((r) => r.x < b.left - 60 || r.x > b.right + 60)) this.packs.splice(i, 1);
    }
  }

  private spawnTrike(owner: Owner): void {
    const b = this.api.bounds;
    const t = this.nearestTarget(owner);
    const top = (t?.y ?? b.centerY) < b.centerY;
    const fromLeft = (t?.x ?? b.centerX) > b.centerX;
    const half = b.height / 2;
    const scale = (half * 0.95) / TRIKE_UNITS;
    // The skull rides a little above the middle of the half; the frill and body tower above.
    const y = (top ? b.top : b.centerY) + half * 0.56;
    this.trikes.push({
      owner, top, dir: fromLeft ? 1 : -1, born: this.now, x: fromLeft ? b.left - 70 * scale : b.right + 70 * scale, y, scale, run: 0, hit: new Set(), charging: false,
    });
    this.sfx(owner, 'quake', fromLeft ? b.left : b.right, 0.7, 0.6);
  }

  private updateTrikes(dt: number): void {
    const now = this.now;
    const b = this.api.bounds;
    for (let i = this.trikes.length - 1; i >= 0; i--) {
      const tr = this.trikes[i];
      if (now - tr.born < TRIKE_WARN_MS) continue;
      if (!tr.charging) {
        tr.charging = true;
        this.sfx(tr.owner, 'roar', tr.x, 0.6, 0.55);
        this.shake(400, 0.006);
      }
      tr.x += tr.dir * TRIKE_SPEED * dt;
      tr.run += dt * 9;
      const y0 = tr.top ? b.top : b.centerY;
      const y1 = tr.top ? b.centerY : b.bottom;
      for (const t of this.targetsOf(tr.owner)) {
        if (tr.hit.has(t) || t.y < y0 - 10 || t.y > y1 + 10) continue;
        if (Math.abs(t.x - (tr.x + tr.dir * 20 * tr.scale)) > 50 * tr.scale) continue;
        tr.hit.add(t);
        this.hurt(tr.owner, t, TRIKE_DMG * graftDamageMult(tr), tr.x, t.y);
        const side = tr.top ? -1 : 1;
        this.knock(t, tr.dir * TRIKE_KNOCK, side * 40, tr.owner);
        this.sfx(tr.owner, 'hit-heavy', t.x, 0.6, 0.7);
        this.shake(160, 0.007);
      }
      if (Math.floor(tr.run / Math.PI) !== Math.floor((tr.run - dt * 9) / Math.PI)) this.shake(60, 0.002);
      const gone = tr.dir > 0 ? tr.x > b.right + 420 * tr.scale : tr.x < b.left - 420 * tr.scale;
      if (gone) this.trikes.splice(i, 1);
    }
  }

  private spawnStego(owner: Owner): void {
    const b = this.api.bounds;
    const t = this.nearestTarget(owner);
    // From whichever edge is farther from the target, so the tail stabs across at it.
    const fromLeft = (t?.x ?? b.centerX) > b.centerX;
    this.stegos.push({
      owner, edgeX: fromLeft ? b.left : b.right, dir: fromLeft ? 1 : -1, stab: 0, phaseAt: this.now,
      y: Phaser.Math.Clamp(t?.y ?? b.centerY, b.top + 30, b.bottom - 30), scale: 1.5, hit: new Set(), struck: false,
    });
  }

  /** How far the tail is in, px, at this point of a stab (0 while it is drawn back). */
  private stegoReach(st: Stego): number {
    const k = this.now - st.phaseAt;
    const full = this.api.bounds.width * STEGO_REACH;
    if (k < STEGO_WARN_MS) return 40 + 20 * Math.sin((k / STEGO_WARN_MS) * Math.PI);
    const k2 = k - STEGO_WARN_MS;
    if (k2 < STEGO_THRUST_MS) return 40 + (full - 40) * (k2 / STEGO_THRUST_MS);
    if (k2 < STEGO_THRUST_MS + STEGO_HOLD_MS) return full;
    const k3 = k2 - STEGO_THRUST_MS - STEGO_HOLD_MS;
    return Math.max(0, full * (1 - k3 / STEGO_BACK_MS));
  }

  private updateStegos(): void {
    const now = this.now;
    const b = this.api.bounds;
    for (let i = this.stegos.length - 1; i >= 0; i--) {
      const st = this.stegos[i];
      const k = now - st.phaseAt;
      const total = STEGO_WARN_MS + STEGO_THRUST_MS + STEGO_HOLD_MS + STEGO_BACK_MS;
      if (k >= STEGO_WARN_MS && k < STEGO_WARN_MS + STEGO_THRUST_MS + STEGO_HOLD_MS) {
        if (!st.struck) {
          st.struck = true;
          this.sfx(st.owner, 'stab', st.edgeX, 0.6, 0.6);
          this.shake(90, 0.004);
        }
        const reach = this.stegoReach(st);
        for (const t of this.targetsOf(st.owner)) {
          if (st.hit.has(t)) continue;
          if (Math.abs(t.y - st.y) > STEGO_BAND + this.bodyR(t) * 0.5) continue;
          if (Math.abs(t.x - st.edgeX) > reach) continue;
          st.hit.add(t);
          this.hurt(st.owner, t, STEGO_DMG * graftDamageMult(st), t.x, st.y);
          this.sfx(st.owner, 'hit-heavy', t.x, 0.9, 0.55);
        }
      }
      if (k >= total) {
        st.stab++;
        if (st.stab >= STEGO_STABS) { this.stegos.splice(i, 1); continue; }
        st.phaseAt = now;
        st.hit = new Set();
        st.struck = false;
        const t = this.nearestTarget(st.owner);
        if (t) st.y = Phaser.Math.Clamp(t.y, b.top + 30, b.bottom - 30);
      }
    }
  }

  // ── Splice's Graft ─────────────────────────────────────────────────────────

  /** Ruin's spikes and Gravity's Harvest: enemy dinosaurs in the circle are gone (a stegosaurus by its tail). */
  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    const gone = (owner: Owner, px: number, py: number, r: number): boolean => {
      if (owner === exceptOwner || Math.hypot(px - x, py - y) > radius + r) return false;
      report?.(px, py);
      n++;
      return true;
    };
    this.mosks = this.mosks.filter((m) => !gone(m.owner, m.x, m.y, 8));
    this.pteros = this.pteros.filter((p) => !gone(p.owner, p.x, p.y, PTERO_HIT_R * 0.6));
    this.packs = this.packs.filter((pk) => {
      pk.raptors = pk.raptors.filter((q) => !gone(pk.owner, q.x, q.y, RAPTOR_CONTACT * 0.5));
      return pk.raptors.length > 0;
    });
    this.trikes = this.trikes.filter((tr) => !gone(tr.owner, tr.x, tr.y, 50 * tr.scale));
    this.stegos = this.stegos.filter((st) => {
      const tip = st.edgeX + st.dir * this.stegoReach(st);
      const px = Phaser.Math.Clamp(x, Math.min(st.edgeX, tip), Math.max(st.edgeX, tip));
      return !gone(st.owner, px, st.y, STEGO_BAND);
    });
    return n;
  }

  /**
   * Splice's Graft on the bone dinosaurs and moskeeters (none of them has health, so a graft on
   * your own is damage only). An enemy one in the circle turns on its summoner's foes: target
   * locks and hit lists are cleared, a latched moskeeter lets go (and what it drank is lost). A
   * raptor pack goes over whole if any of it is inside; a stegosaurus by its tail.
   */
  graftSummons(x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    let n = 0;
    const take = (o: { owner: Owner }, px: number, py: number, flip: () => void): void => {
      if (o.owner !== caster) {
        if (!dryRun) { o.owner = caster; flip(); }
        report?.(px, py, true);
        n++;
      } else if (dryRun ? graftStacks(o) < GRAFT_MAX_STACKS : graftBoost(o)) {
        report?.(px, py, false);
        n++;
      }
    };
    for (const m of this.mosks) {
      if (Math.hypot(m.x - x, m.y - y) > radius + 8) continue;
      take(m, m.x, m.y, () => {
        m.target = null;
        m.drained = 0;
        m.ticks = 0;
        if (m.phase === 'latch') m.phase = 'out';
      });
    }
    for (const p of this.pteros) {
      if (Math.hypot(p.x - x, p.y - y) > radius + PTERO_HIT_R * 0.6) continue;
      take(p, p.x, p.y, () => { p.diveAt = 0; p.hit = false; p.nextDiveAt = this.now + 400; });
    }
    for (const pk of this.packs) {
      const r = pk.raptors.find((q) => Math.hypot(q.x - x, q.y - y) <= radius + RAPTOR_CONTACT * 0.5);
      if (!r) continue;
      take(pk, r.x, r.y, () => { pk.target = this.nearestTarget(caster); pk.tickAt = new Map(); });
    }
    for (const tr of this.trikes) {
      if (Math.hypot(tr.x - x, tr.y - y) > radius + 50 * tr.scale) continue;
      take(tr, tr.x, tr.y, () => { tr.hit = new Set(); });
    }
    for (const st of this.stegos) {
      // Nearest point of the tail (edge → tip) to the centre.
      const tip = st.edgeX + st.dir * this.stegoReach(st);
      const lo = Math.min(st.edgeX, tip);
      const hi = Math.max(st.edgeX, tip);
      const px = Phaser.Math.Clamp(x, lo, hi);
      if (Math.hypot(px - x, st.y - y) > radius + STEGO_BAND) continue;
      take(st, px, st.y, () => { st.hit = new Set(); });
    }
    return n;
  }

  // ── F: Ponder ──────────────────────────────────────────────────────────────

  canPonder(owner: Owner): boolean { return this.side(owner).runes.length > 0; }
  pondering(owner: Owner): boolean { return this.side(owner).ponderUntil > this.now; }

  doPonder(owner: Owner): void {
    const s = this.side(owner);
    if (this.simulates(owner) && !s.runes.length) return;
    for (const k of RUNE_KINDS) s.buff[k] = Math.min(PONDER_STACK_CAP, this.countOf(owner, k));
    s.ponderUntil = this.now + PONDER_MS;
    s.prevHp = this.fighter(owner).hp;
    this.avatar(owner)?.play('flex', this.aimOf(owner), 520);
    this.flare(owner);
    this.sfx(owner, 'crystal-chime', this.fighter(owner).x, 0.9, 0.5);
    this.sfx(owner, 'status-buff', this.fighter(owner).x, 1, 0.4);
  }

  /** Ponder's Flying: the pondering body's speed. */
  private flyMult(owner: Owner): number {
    const s = this.side(owner);
    return s.ponderUntil > this.now ? 1 + FLY_SPEED_PER * s.buff.fly : 1;
  }

  /** Writes the Ponder buffs onto the pondering bodies this machine owns, and Spiked's thorns. */
  private tickPonder(): void {
    const now = this.now;
    const touched = new Set<Fighter>();
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!f || f.netGhost || !this.simulates(owner) || !this.isAmber(owner) || !this.alive(f)) { s.prevHp = -1; continue; }
      const on = s.ponderUntil > now;
      if (!on) { s.prevHp = -1; continue; }
      f.amberIncomingMult = 1 - SPIKE_DR_PER * s.buff.spike;
      f.amberCooldownMult = Math.max(0.6, 1 - RUSH_CD_PER * s.buff.rush);
      touched.add(f);
      this.buffed.add(f);
      // Thorns: a share of what they take goes straight back into whoever is closest.
      if (s.buff.spike > 0 && s.prevHp >= 0 && f.hp < s.prevHp - 0.01) {
        const t = this.nearestTarget(owner);
        const back = (s.prevHp - f.hp) * SPIKE_THORNS_PER * s.buff.spike;
        if (t && back >= 0.5) {
          t.lastIncomingDamage = 0;
          t.takeDamage(Math.max(1, Math.round(back)), { source: f, sourceX: f.x, sourceY: f.y });
          this.puff(t.x, t.y - 6, 10);
        }
      }
      s.prevHp = f.hp;
    }
    for (const f of [...this.buffed]) {
      if (touched.has(f)) continue;
      f.amberIncomingMult = 1;
      f.amberCooldownMult = 1;
      this.buffed.delete(f);
    }
  }

  // ── Q: King Rune ───────────────────────────────────────────────────────────

  doKing(owner: Owner): void {
    const b = this.api.bounds;
    const t = this.nearestTarget(owner);
    const x = Phaser.Math.Clamp(t?.x ?? b.centerX, b.left + 150, b.right - 150);
    this.kings.push({ owner, born: this.now, x, swipes: [], biteX: x, biteAimed: false, roared: false, bitten: false });
    this.avatar(owner)?.play('raise', -Math.PI / 2, 900);
    this.flare(owner);
    this.sfx(owner, 'bone', x, 0.5, 0.7);
    this.sfx(owner, 'boss-intro', x, 1, 0.45);
  }

  private skullY(k: King): number {
    const b = this.api.bounds;
    const age = this.now - k.born;
    const rest = b.top + 26 * KING_SCALE;
    const above = b.top - 90 * KING_SCALE;
    if (age < KING_DESCEND_MS) return Phaser.Math.Linear(above, rest, Phaser.Math.Easing.Cubic.Out(age / KING_DESCEND_MS));
    if (age > KING_LEAVE_AT) return Phaser.Math.Linear(rest, above, Phaser.Math.Easing.Cubic.In(Math.min(1, (age - KING_LEAVE_AT) / (KING_END_AT - KING_LEAVE_AT))));
    return rest + Math.sin(this.t * 1.5) * 4;
  }

  private updateKings(): void {
    const now = this.now;
    const b = this.api.bounds;
    for (let i = this.kings.length - 1; i >= 0; i--) {
      const k = this.kings[i];
      const age = now - k.born;
      if (!k.roared && age >= KING_ROAR_AT) {
        k.roared = true;
        this.side(k.owner).roarSlowUntil = now + ROAR_SLOW_MS;
        this.sfx(k.owner, 'roar', k.x, 0.55, 0.9);
        this.sfx(k.owner, 'screech', k.x, 0.5, 0.4);
        this.shake(700, 0.012);
      }
      // Two swipes of the tiny arms, each aimed where the target is as it winds up.
      SWIPE_AT.forEach((at, si) => {
        if (age >= at - SWIPE_WARN_MS && !k.swipes[si]) {
          const t = this.nearestTarget(k.owner);
          k.swipes[si] = { x: t?.x ?? k.x, y: t?.y ?? b.centerY, at: now + SWIPE_WARN_MS, done: false, side: si === 0 ? -1 : 1 };
        }
        const sw = k.swipes[si];
        if (sw && !sw.done && now >= sw.at) {
          sw.done = true;
          this.sfx(k.owner, 'slash', sw.x, 0.7, 0.6);
          const swipeR = splashOf(this.fighter(k.owner), SWIPE_R);
          for (const t of this.targetsOf(k.owner)) {
            if (Math.hypot(t.x - sw.x, t.y - sw.y) <= swipeR + this.bodyR(t) * 0.5) this.hurt(k.owner, t, SWIPE_DMG, sw.x, sw.y);
          }
          this.shake(120, 0.005);
        }
      });
      if (age >= BITE_WARN_AT && !k.biteAimed) {
        k.biteAimed = true;
        const t = this.nearestTarget(k.owner);
        k.biteX = Phaser.Math.Clamp(t?.x ?? k.x, b.left + BITE_W / 2, b.right - BITE_W / 2);
      }
      if (!k.bitten && age >= BITE_SHUT_AT + BITE_CLOSE_MS * 0.8) {
        k.bitten = true;
        this.sfx(k.owner, 'trap-snap', k.biteX, 0.45, 0.9);
        this.sfx(k.owner, 'hit-heavy', k.biteX, 0.5, 0.7);
        this.shake(380, 0.016);
        for (const t of this.targetsOf(k.owner)) {
          if (Math.abs(t.x - k.biteX) <= BITE_W / 2 + this.bodyR(t) * 0.5) this.hurt(k.owner, t, BITE_DMG, k.biteX, t.y);
        }
      }
      if (age >= KING_END_AT) this.kings.splice(i, 1);
    }
  }

  /** Writes `amberSlowMult` on every body this machine owns that a roar has slowed. */
  private tickSlows(): void {
    const now = this.now;
    const touched = new Set<Fighter>();
    for (const owner of BOTH) {
      if (this.side(owner).roarSlowUntil <= now) continue;
      const foes = owner === 'player' ? this.api.enemies : (this.api.isInvasion ? [] : this.api.player.bodies());
      for (const f of foes) {
        if (!f?.active || f.netGhost) continue;
        f.amberSlowMult = f.unstoppable ? 1 : ROAR_SLOW;
        touched.add(f);
        this.slowed.add(f);
      }
    }
    for (const f of [...this.slowed]) {
      if (touched.has(f)) continue;
      f.amberSlowMult = 1;
      this.slowed.delete(f);
    }
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.slowed) f.amberSlowMult = 1;
    for (const f of this.buffed) { f.amberIncomingMult = 1; f.amberCooldownMult = 1; }
    this.slowed.clear();
    this.buffed.clear();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.sites = this.freshSites();
    this.cubes = [];
    this.mosks = [];
    this.pteros = [];
    this.packs = [];
    this.trikes = [];
    this.stegos = [];
    this.orders = [];
    this.kings = [];
    this.knocks = [];
    this.puffs = [];
    this.encased.clear();
    this.flecks = [];
    this.t = 0;
    this.leftWasDown = false;
    this.digging = false;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx, this.skyGfx, this.hudGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.skyGfx = this.hudGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
    if (!this.skyGfx) this.skyGfx = scene.add.graphics().setDepth(9.5);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(22).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new AmberAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isAmber('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isAmber('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isAmber('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isAmber('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isAmber('player') || this.isAmber('npc')) return false;
    if (this.cubes.length || this.mosks.length || this.pteros.length || this.packs.length || this.trikes.length) return false;
    if (this.stegos.length || this.orders.length || this.kings.length || this.knocks.length || this.puffs.length) return false;
    if (this.slowed.size || this.buffed.size || this.playerAvatar || this.npcAvatar) return false;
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
    const now = this.now;

    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!this.isAmber(owner)) {
        s.runes = [];
        s.wind = false;
        s.ponderUntil = 0;
        s.collect = null;
      }
      if (s.collect && now - s.collect.at > COLLECT_MS) s.collect = null;
      this.updateWind(owner, dt);
    }
    this.updateSites();
    this.updateCubes(dt);
    this.updateMosks(dt);
    this.updateOrders();
    this.updatePteros(dt);
    this.updatePacks(dt);
    this.updateTrikes(dt);
    this.updateStegos();
    this.updateKings();
    this.updateKnocks(dt);
    this.tickSlows();
    this.tickPonder();
    this.puffs = this.puffs.filter((p) => now - p.born < 500);
    for (const fl of this.flecks) {
      fl.vy += 380 * dt;
      fl.x += fl.vx * dt;
      fl.y += fl.vy * dt;
    }
    this.flecks = this.flecks.filter((fl) => now - fl.born < 450);
    this.draw();
    this.updateAvatars(delta);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    const sg = this.skyGfx!;
    const hg = this.hudGfx!;
    gg.clear();
    ag.clear();
    sg.clear();
    hg.clear();
    const now = this.now;
    const t = this.t;
    const b = this.api.bounds;
    const pc = this.col('player');
    const anyAmber = this.isAmber('player') || this.isAmber('npc');

    // Digsites (only while somebody is digging for them).
    if (anyAmber) {
      const nearP = this.isAmber('player') ? this.siteAt('player') : -1;
      this.sites.forEach((site, i) => {
        const p = this.sitePos(i);
        const prog = Math.max(site.prog.player, site.prog.npc);
        const refill = site.ready ? 1 : 1 - Math.max(0, site.refillAt - now) / SITE_REFILL_MS;
        drawDigsite(gg, pc, p.x, p.y, site.ready, prog, refill, nearP === i, t, site.seed);
      });
    }
    for (const fl of this.flecks) drawDirtFleck(ag, pc, fl.x, fl.y, (now - fl.born) / 450);

    // Warnings on the ground for the giants.
    for (const tr of this.trikes) {
      const k = (now - tr.born) / TRIKE_WARN_MS;
      if (k < 1) {
        const y0 = tr.top ? b.top : b.centerY;
        drawWarnBand(gg, this.col(tr.owner), b.left, y0, b.width, b.height / 2, k, t);
      }
    }
    for (const st of this.stegos) {
      const k = (now - st.phaseAt) / STEGO_WARN_MS;
      if (k < 1) {
        const len = b.width * STEGO_REACH;
        const x0 = st.dir > 0 ? st.edgeX : st.edgeX - len;
        drawWarnBand(gg, this.col(st.owner), x0, st.y - STEGO_BAND, len, STEGO_BAND * 2, k, t);
      }
    }
    for (const k of this.kings) {
      const age = now - k.born;
      for (const sw of k.swipes) {
        if (sw && !sw.done) {
          const wk = 1 - (sw.at - now) / SWIPE_WARN_MS;
          const swipeR = splashOf(this.fighter(k.owner), SWIPE_R);
          gg.fillStyle(this.col(k.owner)(0xffb030), 0.08 + 0.12 * wk);
          gg.fillCircle(sw.x, sw.y, swipeR);
          gg.lineStyle(2, this.col(k.owner)(0xffb030), 0.3 + 0.4 * wk);
          gg.strokeCircle(sw.x, sw.y, swipeR * (1.15 - 0.15 * wk));
        }
      }
      if (age >= BITE_WARN_AT && age < BITE_SHUT_AT + BITE_CLOSE_MS) {
        const wk = Math.min(1, (age - BITE_WARN_AT) / (BITE_SHUT_AT - BITE_WARN_AT));
        drawWarnBand(gg, this.col(k.owner), k.biteX - BITE_W / 2, b.top, BITE_W, b.height, wk, t);
      }
    }

    // The raptor pack (ground level, among the fighters).
    for (const pk of this.packs) {
      const col = this.col(pk.owner);
      for (const r of pk.raptors) {
        const bite = r.lungeAt ? Math.sin(Math.min(1, (now - r.lungeAt) / RAPTOR_LUNGE_MS) * Math.PI) : 0.15 + 0.1 * Math.sin(t * 5 + r.slot);
        drawRaptor(ag, col, r.x, r.y - 6, r.dir, r.run, bite, 0.95, 1, t);
      }
    }

    // Moskeeters and sling cubes.
    for (const m of this.mosks) {
      const fill = Math.min(1, m.drained / (MOSK_TICKS * MOSK_TICK_DMG));
      drawMoskeeter(ag, this.col(m.owner), m.x, m.y, m.ang, t, fill, 1, m.seed);
    }
    for (const c of this.cubes) drawAmberCube(ag, this.col(c.owner), c.x, c.y, c.size, c.spin, 1, c.size > 6.5 ? 0.8 : 0.3);
    for (const p of this.puffs) drawBoneDust(ag, pc, p.x, p.y, p.r, (now - p.born) / 500, p.seed);

    for (const [f, e] of this.encased) {
      if (now >= e.until || !this.alive(f)) { this.encased.delete(f); continue; }
      const left = (e.until - now) / 200;
      drawAmberCube(ag, this.col(e.by), f.x, f.y, this.bodyR(f) + 12, 0.35, 0.5 * Math.min(1, left), 0.5);
    }

    // The fighters' own pieces.
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!this.isAmber(owner) || !this.alive(f)) continue;
      const s = this.side(owner);
      const col = this.col(owner);
      const alpha = f.forceInvisible ? 0 : f.alpha;
      // The local player reads their runes off the backpack (shown even while unseen); anyone else's ride under their feet.
      const own = owner === 'player' && this.simulates('player');
      if (own) drawBackpack(hg, col, s.runes, MAX_RUNES, this.api.width / 2, this.api.stripTop(), s.runePopAt, now, t);
      if (alpha <= 0.02) continue;
      if (!own) drawRuneSack(ag, col, s.runes, f.x, f.y + 38, alpha, s.runePopAt, now);
      if (s.wind) {
        const h = this.handSpot(owner);
        const p = this.pouchPos(owner);
        drawSling(ag, col, h.x, h.y, p.x, p.y, s.pouchAng, f.x, f.y, SLING_R, s.charge, t, alpha);
      }
      if (now - s.brushAt < 260 && s.brushSite >= 0) {
        const sp = this.sitePos(s.brushSite);
        const h = this.handSpot(owner);
        const ang = Math.atan2(sp.y - h.y, sp.x - h.x) + Math.sin(((now - s.brushAt) / 260) * Math.PI * 2) * 0.6;
        drawBrush(ag, col, h.x, h.y, ang, alpha);
      }
      if (s.collect) drawCollect(sg, col, s.collect.kind, f.x, f.y, (now - s.collect.at) / COLLECT_MS, t);
    }

    // The giants: pterodactyls, triceratops, stegosaurus tails and the king.
    for (const st of this.stegos) {
      drawStegoTail(sg, this.col(st.owner), st.edgeX, st.y, st.dir, this.stegoReach(st), st.scale, 1, t);
    }
    for (const tr of this.trikes) {
      if (now - tr.born < TRIKE_WARN_MS) {
        // Dust kicked up at the edge it is about to burst through.
        const ex = tr.dir > 0 ? b.left : b.right;
        const y0 = tr.top ? b.top : b.centerY;
        for (let i = 0; i < 5; i++) drawBoneDust(sg, this.col(tr.owner), ex, y0 + b.height / 2 * (0.15 + i * 0.18), 26, ((now - tr.born) / 300 + i * 0.2) % 1, i);
        continue;
      }
      drawTriceratops(sg, this.col(tr.owner), tr.x, tr.y, tr.dir, tr.run, tr.scale, 1, t);
    }
    for (const p of this.pteros) {
      let ang = p.dir > 0 ? 0 : Math.PI;
      let sc = 1;
      if (p.diveAt) {
        const k = (now - p.diveAt) / PTERO_DIVE_MS;
        ang = Math.atan2((p.toY - p.cruiseY) * Math.cos(k * Math.PI) * Math.PI / PTERO_DIVE_MS, (p.toX + p.dir * 70 - p.fromX) / PTERO_DIVE_MS);
        sc = 1 + 0.25 * Math.sin(k * Math.PI);
      }
      drawPterodactyl(sg, this.col(p.owner), p.x, p.y, ang, t * (p.diveAt ? 4 : 7) + p.born, sc, 1, t);
    }
    for (const k of this.kings) {
      const col = this.col(k.owner);
      const age = now - k.born;
      const sy = this.skullY(k);
      const roarK = age >= KING_ROAR_AT && age < KING_ROAR_AT + KING_ROAR_MS ? (age - KING_ROAR_AT) / KING_ROAR_MS : 0;
      const jaw = roarK > 0 ? Math.sin(Math.min(1, roarK * 1.5) * Math.PI * 0.5) * (1 - Math.max(0, roarK - 0.8) * 5) : 0.15;
      if (roarK > 0) drawRoar(sg, col, k.x, sy + 50 * KING_SCALE, roarK, Math.max(b.width, b.height));
      // The tiny arms hang under the skull and swipe.
      SWIPE_AT.forEach((_at, si) => {
        const side = si === 0 ? -1 : 1;
        const sw = k.swipes[si];
        const shx = k.x + side * 58 * KING_SCALE;
        const shy = sy + 58 * KING_SCALE;
        let a = Math.PI / 2 + side * 0.5;
        if (sw) {
          const wk = (now - (sw.at - SWIPE_WARN_MS)) / (SWIPE_WARN_MS + 260);
          if (wk < 0.62) a = Math.PI / 2 + side * (0.5 + 0.9 * Math.min(1, wk / 0.62));
          else if (wk < 1) a = Math.PI / 2 + side * (1.4 - 2.4 * Math.min(1, (wk - 0.62) / 0.2));
          if (sw.done && now - sw.at < 420) drawClawRakes(gg, col, sw.x, sw.y, Math.PI / 2 - side * 0.6, splashOf(this.fighter(k.owner), SWIPE_R) * 2, (now - sw.at) / 420);
        }
        drawTRexArm(sg, col, shx, shy, a, -side, KING_SCALE * 0.9, 1);
      });
      drawTRexSkull(sg, col, k.x, sy, KING_SCALE, jaw, roarK, 1, t);
      if (age >= BITE_WARN_AT && age < KING_LEAVE_AT) {
        const open = age < BITE_SHUT_AT ? Math.min(1, (age - BITE_WARN_AT) / 400) * 0.06 : 0;
        const close = age < BITE_SHUT_AT ? 0 : Math.min(1, (age - BITE_SHUT_AT) / BITE_CLOSE_MS);
        const fade = age > KING_LEAVE_AT - 300 ? (KING_LEAVE_AT - age) / 300 : 1;
        drawBiteJaws(sg, col, k.biteX, b.top - 10, b.bottom + 10, b.centerY, BITE_W, Math.max(open, close), Math.min(1, (age - BITE_WARN_AT) / 300) * fade);
      }
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { const g = f as Fighter | null; av.update(delta, g?.x ?? 0, g?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(false);
      if (av instanceof AmberAvatar) {
        av.runes = s.runes;
        const want = s.ponderUntil > this.now ? 1 : 0;
        av.ponder += (want - av.ponder) * Math.min(1, delta / 250);
      }
      const brushing = this.now - s.brushAt < 320 && s.brushSite >= 0;
      if (s.wind) av.setHold('gun', s.pouchAng);
      else if (brushing) {
        const sp = this.sitePos(s.brushSite);
        av.setHold('sow', Math.atan2(sp.y - f.y, sp.x - f.x));
      } else av.setHold(null, ang);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    const leftDown = pointer.leftButtonDown();
    const leftJust = leftDown && !this.leftWasDown;
    const leftUp = !leftDown && this.leftWasDown;
    this.leftWasDown = leftDown;
    if (!this.isAmber('player')) { this.digging = false; return; }
    const p = this.api.player;
    if (!this.alive(p)) return;
    const s = this.sides.player;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;

    if (leftJust) {
      const site = this.siteAt('player');
      if (site >= 0) {
        this.digging = true;
        this.stroke('player', site);
        s.nextStrokeAt = this.now + STROKE_MS;
      } else if (p.getCooldownRatio(AMBER_ID.sling) >= 1) {
        this.startWind('player', false);
        this.relay('player', 'amb-wu');
      }
    } else if (leftDown && this.digging && this.now >= s.nextStrokeAt) {
      const site = this.siteAt('player');
      if (site >= 0) { this.stroke('player', site); s.nextStrokeAt = this.now + STROKE_MS; }
    }
    if (!leftDown) this.digging = false;
    if (leftUp && s.wind) {
      this.relay('player', `amb-ch:${Math.round(s.charge * 100)}`);
      if (!p.castAbility(AMBER_ID.sling, ctx())) s.wind = false;
    }

    if (just(eKey)) p.castAbility(AMBER_ID.moskeeters, ctx());
    if (just(rKey) && this.canSummon('player')) p.castAbility(AMBER_ID.summon, ctx());
    if (just(fKey) && this.canPonder('player')) p.castAbility(AMBER_ID.ponder, ctx());
    if (just(qKey)) p.castAbility(AMBER_ID.king, ctx());
  }

  getPlayerSpeedMult(): number {
    const p = this.api.player;
    return p.amberSlowMult * (this.isAmber('player') ? this.flyMult('player') : 1);
  }

  getNpcSpeedMult(): number {
    const n = this.api.npc;
    return n.amberSlowMult * (this.isAmber('npc') ? this.flyMult('npc') : 1);
  }

  playerVelocity(): { vx: number; vy: number } | null {
    return this.knocks.some((k) => k.f === this.api.player) ? { vx: 0, vy: 0 } : null;
  }

  isPlayerControlLost(): boolean { return this.knocks.some((k) => k.f === this.api.player); }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (!this.isAmber('player')) return null;
    if (abilityId === AMBER_ID.sling && s.wind) return s.charge;
    if ((abilityId === AMBER_ID.summon || abilityId === AMBER_ID.ponder) && !s.runes.length) return 0;
    if (abilityId === AMBER_ID.ponder && s.ponderUntil > time) return (s.ponderUntil - time) / PONDER_MS;
    return null;
  }

  /** Online pseudo-casts: anything `amb-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('amb-')) return false;
    const [head, a, b] = id.split(':');
    const s = this.sides.npc;
    const codes = (str: string | undefined): RuneKind[] => (str ?? '').split('').map((c) => CODE_RUNE[c]).filter((r): r is RuneKind => !!r);
    switch (head) {
      case 'amb-rn':
        s.runes = codes(a).slice(0, MAX_RUNES);
        s.runePopAt = this.now;
        break;
      case 'amb-dug': {
        const i = Number(a);
        const kind = CODE_RUNE[b ?? ''];
        if (i >= 0 && i < this.sites.length && kind) this.dug('npc', i, kind);
        break;
      }
      case 'amb-wu':
        this.startWind('npc', true);
        break;
      case 'amb-ch': {
        const n = Number(a);
        if (Number.isFinite(n)) s.charge = Phaser.Math.Clamp(n / 100, 0, 1);
        break;
      }
      case 'amb-sm': {
        const runes = codes(a);
        s.runes = [];
        if (runes.length) this.raise('npc', runes);
        break;
      }
      case 'amb-hd': {
        const ms = Number(a);
        if (Number.isFinite(ms) && ms > 0) this.encase('npc', this.api.player, Math.min(2000, ms));
        break;
      }
      case 'amb-kn': {
        const dx = Number(a);
        const dy = Number(b);
        if (Number.isFinite(dx) && Number.isFinite(dy)) this.knock(this.api.player, dx, dy, 'npc');
        break;
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Digsite → Summon / Ponder: runes are the resource, so the bot goes digging when the sack is
  //     light and the target is not on top of it (`nearestReadySite`, `siteAt`).
  //   Ponder → Summon: Ponder does not spend runes and Terror's damage buff carries onto the
  //     dinosaurs, so with Terror (or Rushing) in the sack the bot ponders first, then summons.
  //   Swing → Sling: the whirl is the damage — the bot winds up to a difficulty-set charge.
  //   Moskeeters heal: thrown when hurt and in range, so the drink comes back as health.
  //   King Rune: the roar's slow sets up the bite, so it is thrown once the target is not at range.

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const self = b.self;
    const s = this.sides.npc;
    const bounds = this.api.bounds;
    const lvl = Phaser.Math.Clamp(Math.round(this.api.npcLevel), 0, BOT_RELEASE_AT.length - 1);
    const now = this.now;

    // Mid-swing: keep whirling until the charge is worth it, then let go.
    if (s.wind) {
      // Trebuchet: hold on for the swing that sets them in amber.
      const enough = this.focus('npc', 'trebuchet') ? Math.max(TREBUCHET_AT + 0.02, BOT_RELEASE_AT[lvl]) : BOT_RELEASE_AT[lvl];
      if (s.charge >= enough || now - s.windAt > 1600) {
        const c = cast(AMBER_ID.sling);
        if (!c) s.wind = false;
        return c;
      }
    }

    if (!b.skipSpecials) {
      if (b.cast(AMBER_ID.king, t.x, t.y)) return AMBER_ID.king;
      const runes = s.runes.length;
      const ponderFirst = (this.countOf('npc', 'terror') > 0 || this.countOf('npc', 'rush') > 0) && !this.pondering('npc');
      if (runes >= 2 && ponderFirst && self.getCooldownRatio(AMBER_ID.summon) >= 1) {
        const c = cast(AMBER_ID.ponder);
        if (c) return c;
      }
      if (runes >= 3 || (runes >= 1 && (t.hp / Math.max(1, t.maxHp) < 0.35 || this.pondering('npc')))) {
        const c = cast(AMBER_ID.summon);
        if (c) return c;
      }
      if (runes >= 1 && b.hpRatio < 0.5 && this.countOf('npc', 'spike') > 0 && !this.pondering('npc')) {
        const c = cast(AMBER_ID.ponder);
        if (c) return c;
      }
      if (b.dist < 420 && (b.hpRatio < 0.8 || b.dist < 220 || this.focus('npc', 'bloodsucker'))) {
        const c = cast(AMBER_ID.moskeeters, t.x, t.y);
        if (c) return c;
      }
    }

    // Digging: the sack is light and the target is not breathing down our neck.
    const here = this.siteAt('npc');
    if (here >= 0 && s.runes.length < 4 && (b.dist > 160 || b.hpRatio > 0.6)) {
      b.stop();
      if (now >= s.nextStrokeAt) {
        s.nextStrokeAt = now + BOT_STROKE_MS[lvl];
        this.stroke('npc', here);
      }
      return null;
    }
    if (s.runes.length < 3 && (b.dist > 220 || b.hpRatio > 0.65)) {
      const site = this.nearestReadySite('npc');
      if (site >= 0) {
        const p = this.sitePos(site);
        b.moveToward(p.x, p.y, DIG_RANGE * 0.5);
        if (!s.wind && b.dist < 380 && self.getCooldownRatio(AMBER_ID.sling) >= 1) this.startWind('npc', true);
        return null;
      }
    }

    // A slinger's distance.
    const want = 260;
    if (b.dist < want - 100) {
      const away = Math.atan2(self.y - t.y, self.x - t.x);
      const gx = Phaser.Math.Clamp(self.x + Math.cos(away) * 150, bounds.left + 40, bounds.right - 40);
      const gy = Phaser.Math.Clamp(self.y + Math.sin(away) * 150, bounds.top + 40, bounds.bottom - 40);
      b.moveToward(gx, gy, 10);
    } else if (b.dist > want + 180) {
      b.moveToward(t.x, t.y, want);
    }
    if (!s.wind && self.getCooldownRatio(AMBER_ID.sling) >= 1) this.startWind('npc', true);
    return null;
  }
}
