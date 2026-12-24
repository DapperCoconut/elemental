import Phaser from 'phaser';
import { Fighter, DamageOpts, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { ELEMENT_TEXTURES } from '../../scenes/arena/arenaConstants';
import { buildDate, DATE_QUESTIONS, DateScript } from './RomanceDate';
import {
  ROMANCE, RomanceAvatar, RomanceColorFn,
  datePlates, drawBiteHeart, drawBiteHit, drawBlush, drawChocoBurst, drawChocolate, drawDashStreak, drawDateBubble,
  drawDateFrame, drawFedoraScreen, drawFlyingHeart, drawGoo, drawGooed, drawKiss, drawMuzzle, drawSpare, drawSwoon,
  fancyHeart, heart,
} from './RomanceVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const ROMANCE_ELEMENT_ID = 'romance';
export const ROMANCE_ID = {
  bite: 'romance-bite',
  smooch: 'romance-smooch',
  chocolates: 'romance-chocolates',
  makeout: 'romance-makeout',
  shot: 'romance-shot',
};

// ── Vulnerable (passive) ──────────────────────────────────────────────────────
/** Health ratios below which an enemy reaches tier 1 / 2 / 3. */
const TIER_AT = [0.75, 0.5, 0.25];
/** Damage the enemy takes from Passion's own attacks, by tier. */
const TAKEN = [1, 1.15, 1.22, 1.35];
/** Damage the enemy deals to the Passion user, by tier. */
const DEALT = [1, 1, 0.85, 0.72];
/** Tier 3: the enemy loses this share of max health a second. */
const BLEED_PCT = 0.01;
const BLEED_TICK_MS = 500;
/** Tier 3 and the Passion user under this health: the enemy spares them. */
const SPARE_HP = 0.2;
const SPARE_MS = 3000;
const SPARE_CD_MS = 12000;

// ── Love Bite (Click) ─────────────────────────────────────────────────────────
const BITE_SPEED = 640;
const BITE_RANGE = 540;
const BITE_R = 7;
const BITE_MIN = 5;
const BITE_MAX = 16;

// ── Smooch (E) ────────────────────────────────────────────────────────────────
const SMOOCH_DASH = 170;
const SMOOCH_DASH_MS = 180;
const SMOOCH_KISS_MS = 900;
const SMOOCH_DMG = 22;
const SMOOCH_TIER = 0.3;
const THROW_DIST = 170;
const FLING_MS = 260;
/** How far in front a dash catches someone (beyond both bodies). */
const GRAB_REACH = 18;
const KISS_HEART_MS = 110;
const KISS_HEART_DMG = 3;

// ── Box of Chocolates (R) ─────────────────────────────────────────────────────
const CHOC_N = 7;
const CHOC_SPREAD = 0.55;
const CHOC_NEAR = 150;
const CHOC_FAR = 270;
const CHOC_FLIGHT_MS = 480;
const CHOC_R = 44;
const CHOC_DMG = 9;
const GOO_MS = 3000;
const GOO_DPS = 2.5;
const GOO_DPS_TIER = 1.5;
const GOO_MAX_STACKS = 3;
const GOO_TICK_MS = 250;
const PUDDLE_MS = 2600;

// ── Make-out (F) ──────────────────────────────────────────────────────────────
const MAKEOUT_DASH = 230;
const MAKEOUT_DASH_MS = 200;
const MAKEOUT_MS = 1600;
const MAKEOUT_DMG = 34;
const MAKEOUT_TIER = [1, 1, 1.6, 2.3];
const MAKEOUT_MIN_TIER = 2;
const SWOON_HP = 0.15;
const LAUNCH_DIST = 110;

// ── Shoot Your Shot! (Q) ──────────────────────────────────────────────────────
const DATE_RANGE = 700;
const INTRO_MS = 3400;
const ASK_MS = 6500;
const REVEAL_MS = 900;
const OUTRO_MS = 1600;
/** Damage by right answers (0…5), before the vulnerability bonus. */
const DATE_DMG = [4, 9, 20, 38, 62, 95];
const DATE_TIER = 0.2;
const DATE_VERDICT = [
  'I am going to go now. Please do not follow me.',
  'That was… a lot.',
  'You were sweet. Mostly.',
  'I had a nice time. Really.',
  'Call me. Tonight.',
  'Where have you BEEN all my life?',
];

// Focuses
/** Cupid: the heart of the heart, three times running. */
const CUPID_BITE_MAX = 22;
const CUPID_BITE_MIN = 2;
const CUPID_CLOSE = 0.75;
const CUPID_EVERY = 3;
const CUPID_BONUS = 20;
/** Chocolatier: a bigger box, and puddles that keep the goo on. */
const CHOCOLATIER_N = 11;
const CHOCOLATIER_STACKS = 5;
const CHOCOLATIER_PUDDLE_MS = 6000;
const CHOCOLATIER_CLING_MS = 400;
const CHOCOLATIER_BITE_MIN = 3;
const CHOCOLATIER_BITE_MAX = 10;
/** Heartbreaker: grabbed sooner, swooning sooner. */
const BREAKER_MIN_TIER = 1;
const BREAKER_SWOON_HP = 0.25;
const BREAKER_CHOC_N = 4;

interface Pt { x: number; y: number }

interface Bite { x: number; y: number; vx: number; vy: number; traveled: number; seed: number }
interface Dash { kind: 'smooch' | 'makeout'; fromX: number; fromY: number; ang: number; dist: number; ms: number; born: number }
interface Grab { kind: 'smooch' | 'makeout'; target: Fighter; born: number; until: number; ang: number; heartClock: number; midDone: boolean }
interface Choc { x0: number; y0: number; x1: number; y1: number; born: number; kind: number; seed: number }
interface Puddle { x: number; y: number; born: number; seed: number }
interface Particle { x: number; y: number; vx: number; vy: number; born: number; life: number; s: number; rot: number; deep: boolean; hits: Set<Fighter> | null }
interface Fx { kind: 'bite' | 'burst' | 'swoon' | 'muzzle' | 'broken'; x: number; y: number; born: number; close: number; ang: number; seed: number }
interface Streak { x0: number; y0: number; x1: number; y1: number; born: number; seed: number }

interface DateState {
  target: Fighter;
  script: DateScript;
  seed: number;
  born: number;
  phase: 'intro' | 'ask' | 'reveal' | 'outro';
  phaseAt: number;
  qi: number;
  picked: number;
  right: boolean[];
  botPickAt: number;
  /** Driven by the caster's machine through `rmc-ans` (we only watch). */
  spectator: boolean;
  /** Final tier, for the overlay's blush. */
  tier: number;
}

interface Side {
  bites: Bite[];
  /** Cupid: dead-centre hearts in a row. */
  streak: number;
  dash: Dash | null;
  grab: Grab | null;
  chocs: Choc[];
  puddles: Puddle[];
  hearts: Particle[];
  fx: Fx[];
  streaks: Streak[];
  date: DateState | null;
}

function makeSide(): Side {
  return { bites: [], streak: 0, dash: null, grab: null, chocs: [], puddles: [], hearts: [], fx: [], streaks: [], date: null };
}

interface Victim {
  by: Owner;
  goo: number[];
  gooTick: number;
  bleedTick: number;
  spareUntil: number;
  spareReadyAt: number;
  fling: { fromX: number; fromY: number; toX: number; toY: number; born: number } | null;
}

interface Overlay {
  gfx: Phaser.GameObjects.Graphics;
  top: Phaser.GameObjects.Graphics;
  img: Phaser.GameObjects.Image | null;
  name: Phaser.GameObjects.Text;
  line: Phaser.GameObjects.Text;
  hint: Phaser.GameObjects.Text;
  opts: Phaser.GameObjects.Text[];
  key: string;
  date: DateState;
  openedAt: number;
  hover: number;
}

/**
 * Passion — a well-dressed pink gentleman, a rose in his fedora and a heart-barrelled pistol in
 * his hand. Id `romance` (`passion` is Devotion's). See `src/elements/romance.ts` for the keys.
 *
 * - **Vulnerable** (passive) — every enemy of a Passion user blushes as their health falls: under
 *   75% they take more from Passion's attacks; under 50% they also deal Passion less; under 25%
 *   (deep crimson) both grow, they bleed health over time, and if Passion is nearly dead they
 *   spare them — no attacks for 3s (once per 12s).
 * - **Love Bite** — a heart shot whose damage falls off with how far from the target's centre it
 *   strikes (the heart), from 16 dead-centre to 5 on a graze.
 * - **Smooch** — a dash that catches whoever is in front, kisses them (hearts fly off and nick
 *   anyone else) and flings them away. Scales with the tier.
 * - **Box of Chocolates** — seven truffles lobbed in an arc; each bursts in goo (damage plus a
 *   stacking DoT that scales with the tier) and leaves a puddle.
 * - **Make-out** — tier 2+ only. Dash, grab, hide behind the fedora; huge damage by tier, and a
 *   date under 15% health swoons and dies.
 * - **Shoot Your Shot!** — both are frozen in a dating sim: five hard questions (memory, the
 *   date's own kit, reading traps). The final hit scales with right answers and the tier.
 *
 * Online the owner's sim decides every hit; a body is moved only by the machine that owns it.
 * Grabs, flings, the swoon and the dating sim travel as `rmc-*` pseudo-casts (see `replayNet`).
 * Invasion: blush, goo and grabs work on husks; the "deal Passion less" tier reads the attacker
 * through `Fighter.romanceOutgoingMult` (set on husks) where the hit names its source.
 */
export class RomanceKit implements KitModule {
  readonly id = ROMANCE_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: RomanceColorFn;
  private readonly ncol: RomanceColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private overlay: Overlay | null = null;
  private numKeys: Phaser.Input.Keyboard.Key[] | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private victims = new Map<Fighter, Victim>();
  private marked = new Set<Fighter>();
  private guarded = new Set<Fighter>();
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
  private col(owner: Owner): RomanceColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private mirrorX(x: number): number { return this.api.width - x; }

  private focus(owner: Owner, name: 'cupid' | 'chocolatier' | 'heartbreaker'): boolean {
    return this.api.hasFocus(owner, `romance-${name}`);
  }
  private biteDmg(owner: Owner, close: number): number {
    const [min, max] = this.focus(owner, 'cupid') ? [CUPID_BITE_MIN, CUPID_BITE_MAX]
      : this.focus(owner, 'chocolatier') ? [CHOCOLATIER_BITE_MIN, CHOCOLATIER_BITE_MAX] : [BITE_MIN, BITE_MAX];
    return min + (max - min) * close;
  }
  private chocCount(owner: Owner): number {
    return this.focus(owner, 'chocolatier') ? CHOCOLATIER_N : this.focus(owner, 'heartbreaker') ? BREAKER_CHOC_N : CHOC_N;
  }
  private puddleMs(owner: Owner): number { return this.focus(owner, 'chocolatier') ? CHOCOLATIER_PUDDLE_MS : PUDDLE_MS; }
  private makeoutTier(owner: Owner): number { return this.focus(owner, 'heartbreaker') ? BREAKER_MIN_TIER : MAKEOUT_MIN_TIER; }
  private swoonHp(owner: Owner): number { return this.focus(owner, 'heartbreaker') ? BREAKER_SWOON_HP : SWOON_HP; }

  private isRomance(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === ROMANCE_ELEMENT_ID : this.api.npcElementId === ROMANCE_ELEMENT_ID;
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

  private nearestTarget(owner: Owner, x: number, y: number, within = Infinity, ok?: (f: Fighter) => boolean): Fighter | null {
    let best: Fighter | null = null;
    let bestD = within;
    for (const t of this.targetsOf(owner)) {
      if (ok && !ok(t)) continue;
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

  /** Vulnerable tier of a fighter, 0…3, from its health. */
  tier(f: Fighter | null | undefined): number {
    if (!f || f.maxHp <= 0) return 0;
    const r = f.hp / f.maxHp;
    return r < TIER_AT[2] ? 3 : r < TIER_AT[1] ? 2 : r < TIER_AT[0] ? 1 : 0;
  }

  /** Every Passion hit goes through here — and only on the sim that decides it. Vulnerable amplifies it. */
  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts, raw = false): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    const amt = raw ? dmg : dmg * TAKEN[this.tier(t)];
    t.takeDamage(Math.max(1, Math.round(amt)), { source: f, sourceX: f.x, sourceY: f.y, ...opts });
  }

  private victim(f: Fighter, by: Owner): Victim {
    let v = this.victims.get(f);
    if (!v) {
      v = { by, goo: [], gooTick: 0, bleedTick: 0, spareUntil: 0, spareReadyAt: 0, fling: null };
      this.victims.set(f, v);
    }
    v.by = by;
    return v;
  }

  /** Hold a body still this frame (and a little longer) while something else is moving it. */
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
    const s = this.side(owner);
    if (s.grab) return s.grab.ang;
    if (s.date) return Math.atan2(s.date.target.y - f.y, s.date.target.x - f.x);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return Math.atan2(p.worldY - f.y, p.worldX - f.x);
    }
    const t = this.nearestTarget(owner, f.x, f.y) ?? (owner === 'npc' ? this.api.player : null);
    return t ? Math.atan2(t.y - f.y, t.x - f.x) : f.facingAngle;
  }

  /** The heart muzzle of the pistol. */
  private muzzleOf(owner: Owner): Pt {
    const f = this.fighter(owner);
    const av = this.avatar(owner);
    const a = this.aimOf(owner);
    const h = av ? av.castHand() : { x: f.x + Math.cos(a) * 16, y: f.y + Math.sin(a) * 16 };
    return { x: h.x + Math.cos(a) * 22, y: h.y + Math.sin(a) * 22 };
  }

  private addFx(owner: Owner, kind: Fx['kind'], x: number, y: number, close = 0, ang = 0): void {
    this.side(owner).fx.push({ kind, x, y, born: this.now, close, ang, seed: Math.random() * 10 });
  }

  private spill(owner: Owner, x: number, y: number, n: number, speed: number, deep: boolean, hurts: boolean): void {
    const s = this.side(owner);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.6 + Math.random() * 0.6);
      s.hearts.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, born: this.now, life: 600 + Math.random() * 400,
        s: 4 + Math.random() * 3, rot: (Math.random() - 0.5) * 0.6, deep, hits: hurts ? new Set() : null,
      });
    }
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: a heart shot from the pistol. */
  doBite(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const m = this.muzzleOf(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.side(owner).bites.push({ x: m.x, y: m.y, vx: Math.cos(ang) * BITE_SPEED, vy: Math.sin(ang) * BITE_SPEED, traveled: 0, seed: Math.random() * 10 });
    this.addFx(owner, 'muzzle', m.x, m.y, 0, ang);
    const av = this.avatar(owner);
    if (av instanceof RomanceAvatar) av.kick = 1;
    this.sfx(owner, 'boing', f.x, 1.6, 0.35);
  }

  /** E: dash forward; whoever is in front gets kissed. */
  doSmooch(owner: Owner, tx: number, ty: number): void {
    this.startDash(owner, 'smooch', tx, ty, SMOOCH_DASH, SMOOCH_DASH_MS);
    this.sfx(owner, 'whoosh', this.fighter(owner).x, 1.4, 0.5);
  }

  /** F: dash forward and grab a vulnerable date. */
  doMakeout(owner: Owner, tx: number, ty: number): void {
    this.startDash(owner, 'makeout', tx, ty, MAKEOUT_DASH, MAKEOUT_DASH_MS);
    this.sfx(owner, 'whoosh', this.fighter(owner).x, 1.1, 0.55);
  }

  private startDash(owner: Owner, kind: Dash['kind'], tx: number, ty: number, dist: number, ms: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.grab = null;
    s.dash = { kind, fromX: f.x, fromY: f.y, ang, dist, ms, born: this.now };
    this.avatar(owner)?.play('dash', ang);
  }

  /** Whether Make-out has a date to grab: a vulnerable enough enemy within the dash. */
  canMakeout(owner: Owner): boolean {
    const f = this.fighter(owner);
    return !!this.nearestTarget(owner, f.x, f.y, MAKEOUT_DASH + 50, (t) => this.tier(t) >= this.makeoutTier(owner));
  }

  /** R: seven chocolates lobbed in a fan across the aim. */
  doChocolates(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const now = this.now;
    const n = this.chocCount(owner);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const a = ang - CHOC_SPREAD + u * CHOC_SPREAD * 2;
      const d = i % 2 === 0 ? CHOC_FAR - Math.abs(u - 0.5) * 60 : CHOC_NEAR + Math.abs(u - 0.5) * 30;
      const p = this.clampToArena(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d);
      s.chocs.push({ x0: f.x, y0: f.y - 8, x1: p.x, y1: p.y, born: now + i * 45, kind: i, seed: i * 3.7 + Math.random() });
    }
    this.avatar(owner)?.play('sweep', ang);
    this.sfx(owner, 'whoosh', f.x, 0.9, 0.45);
  }

  /** The date: whoever this Q would sweep away (the nearest enemy in range). */
  dateTarget(owner: Owner): Fighter | null {
    const f = this.fighter(owner);
    return this.nearestTarget(owner, f.x, f.y, DATE_RANGE);
  }

  /** Q: off to the dating sim. */
  doShot(owner: Owner, _tx: number, _ty: number): void {
    if (!this.simulates(owner)) return; // the date's seed arrives as `rmc-sim`
    const t = this.dateTarget(owner);
    if (!t) return; // input and the bot both check `dateTarget` before casting
    const seed = Math.floor(Math.random() * 1e9);
    this.startDate(owner, t, seed, false);
    this.relay(owner, `rmc-sim:${seed}`);
  }

  private startDate(owner: Owner, target: Fighter, seed: number, spectator: boolean): void {
    const s = this.side(owner);
    const elId = target.element?.id ?? 'fire';
    s.dash = null;
    s.grab = null;
    s.date = {
      target, script: buildDate(seed, elId), seed, born: this.now, phase: 'intro', phaseAt: this.now, qi: 0, picked: -1,
      right: [], botPickAt: 0, spectator, tier: this.tier(target),
    };
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'crystal-chime', this.fighter(owner).x, 1.3, 0.6);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.marked) { f.romanceIncomingMult = 1; f.romanceOutgoingMult = 1; }
    this.marked.clear();
    for (const f of this.guarded) f.setMenuGuard('romance-date', false);
    this.guarded.clear();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.victims.clear();
    this.ptrWas = false;
    this.t = 0;
    this.closeOverlay();
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    for (const g of [this.groundGfx, this.airGfx]) g?.destroy();
    this.groundGfx = this.airGfx = null;
    this.numKeys = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new RomanceAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isRomance('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isRomance('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isRomance('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isRomance('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isRomance('player') || this.isRomance('npc')) return false;
    if (this.victims.size || this.marked.size || this.guarded.size || this.playerAvatar || this.npcAvatar || this.overlay) return false;
    return !BOTH.some((o) => {
      const s = this.side(o);
      return s.bites.length || s.dash || s.grab || s.chocs.length || s.puddles.length || s.hearts.length || s.fx.length || s.date;
    });
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx || this.airGfx) {
        for (const g of [this.groundGfx, this.airGfx]) g?.destroy();
        this.groundGfx = this.airGfx = null;
      }
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();

    for (const owner of BOTH) {
      const live = this.isRomance(owner) && this.alive(this.fighter(owner));
      if (!live) this.dropSide(owner);
      this.tickBites(owner, dt);
      this.tickDash(owner);
      this.tickGrab(owner, dt);
      this.tickChocs(owner);
      this.tickHearts(owner, dt);
      this.tickDate(owner);
      this.tickEffects(owner);
    }
    this.tickVictims();
    this.syncGuards();
    this.draw();
    this.updateOverlay();
    this.updateAvatars(delta);
  }

  /** The Passion on this side is gone: everything they were doing stops. */
  private dropSide(owner: Owner): void {
    const s = this.side(owner);
    s.dash = null;
    s.grab = null;
    s.date = null;
  }

  private tickBites(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const keep: Bite[] = [];
    for (const b of s.bites) {
      const x0 = b.x;
      const y0 = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.traveled += BITE_SPEED * dt;
      let hitT: Fighter | null = null;
      let off = 0;
      for (const t of this.targetsOf(owner)) {
        const [cx, cy] = closestOnSeg(t.x, t.y, x0, y0, b.x, b.y);
        const d = Math.hypot(t.x - cx, t.y - cy);
        if (d > this.bodyR(t) + BITE_R) continue;
        hitT = t;
        // Cupid and Chocolatier go by how far off centre its line runs, not where it first touched (nearly always the rim).
        off = this.focus(owner, 'cupid') || this.focus(owner, 'chocolatier')
          ? Math.abs((t.x - b.x) * b.vy - (t.y - b.y) * b.vx) / BITE_SPEED : d;
        break;
      }
      if (hitT) {
        const close = 1 - Phaser.Math.Clamp(off / (this.bodyR(hitT) + BITE_R), 0, 1);
        this.hit(owner, hitT, this.biteDmg(owner, close) + (this.cupidHit(owner, hitT, close) ? CUPID_BONUS : 0));
        this.addFx(owner, 'bite', b.x, b.y, close);
        if (close > 0.75) this.sfx(owner, 'crystal-chime', hitT.x, 1.8, 0.4);
        continue;
      }
      const bd = this.api.bounds;
      if (b.traveled > BITE_RANGE || !bd.contains(b.x, b.y)) { s.streak = 0; continue; }
      keep.push(b);
    }
    s.bites = keep;
  }

  /** Cupid: counts dead-centre hearts; true on the third in a row. */
  private cupidHit(owner: Owner, t: Fighter, close: number): boolean {
    if (!this.focus(owner, 'cupid')) return false;
    const s = this.side(owner);
    s.streak = close > CUPID_CLOSE ? s.streak + 1 : 0;
    if (s.streak < CUPID_EVERY) {
      if (s.streak) this.spill(owner, t.x, t.y - 10, 2 * s.streak, 80, false, false);
      return false;
    }
    s.streak = 0;
    this.addFx(owner, 'swoon', t.x, t.y);
    this.spill(owner, t.x, t.y, 12, 200, true, false);
    this.sfx(owner, 'holy-chord', t.x, 1.8, 0.4);
    return true;
  }

  private tickDash(owner: Owner): void {
    const s = this.side(owner);
    const d = s.dash;
    if (!d) return;
    const f = this.fighter(owner);
    const k = (this.now - d.born) / d.ms;
    // The offline bot is moved here; the player through `playerVelocity`; a replica by its own machine.
    if (owner === 'npc' && this.simulates('npc') && this.owns(f)) {
      const u = Math.min(1, k);
      this.hold(f, 60);
      this.place(f, d.fromX + Math.cos(d.ang) * d.dist * u, d.fromY + Math.sin(d.ang) * d.dist * u);
    }
    if (this.simulates(owner)) {
      for (const t of this.targetsOf(owner)) {
        if (d.kind === 'makeout' && this.tier(t) < this.makeoutTier(owner)) continue;
        const dx = t.x - f.x;
        const dy = t.y - f.y;
        const dist = Math.hypot(dx, dy);
        if (dist > this.bodyR(f) + this.bodyR(t) + GRAB_REACH) continue;
        if (dist > 8 && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - d.ang)) > 1.3) continue;
        this.grab(owner, d.kind, t);
        return;
      }
    }
    if (k >= 1) {
      s.streaks.push({ x0: d.fromX, y0: d.fromY, x1: f.x, y1: f.y, born: this.now, seed: Math.random() * 10 });
      s.dash = null;
    }
  }

  private grab(owner: Owner, kind: Grab['kind'], t: Fighter): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const d = s.dash;
    if (d) s.streaks.push({ x0: d.fromX, y0: d.fromY, x1: f.x, y1: f.y, born: this.now, seed: Math.random() * 10 });
    s.dash = null;
    const ang = Math.atan2(t.y - f.y, t.x - f.x);
    const ms = kind === 'smooch' ? SMOOCH_KISS_MS : MAKEOUT_MS;
    s.grab = { kind, target: t, born: this.now, until: this.now + ms, ang, heartClock: 0, midDone: false };
    if (kind === 'smooch') this.hit(owner, t, SMOOCH_DMG * 0.3 * (1 + SMOOCH_TIER * this.tier(t)));
    this.avatar(owner)?.setHold('draw', ang);
    this.sfx(owner, kind === 'smooch' ? 'boing' : 'crystal-chime', f.x, kind === 'smooch' ? 0.8 : 0.7, 0.6);
    if (t === this.api.npc) this.relay(owner, `rmc-grab:${kind === 'smooch' ? 's' : 'm'}`);
  }

  private tickGrab(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const g = s.grab;
    if (!g) return;
    const f = this.fighter(owner);
    const t = g.target;
    if (!this.alive(t) || !this.alive(f)) { s.grab = null; return; }
    const now = this.now;
    // Both stay put; the date is held right in front of the caster (by whoever owns that body).
    if (owner === 'npc' && this.owns(f)) this.hold(f, 80);
    if (this.owns(t)) {
      this.hold(t, 80);
      t.applyDisarm(120);
      const gap = this.bodyR(f) + this.bodyR(t) - 6;
      this.place(t, f.x + Math.cos(g.ang) * gap, f.y + Math.sin(g.ang) * gap);
    }
    // Hearts pour out of the kiss.
    g.heartClock += dt * 1000;
    const mx = (f.x + t.x) / 2;
    const my = (f.y + t.y) / 2 - 8;
    const every = g.kind === 'smooch' ? KISS_HEART_MS : KISS_HEART_MS * 0.6;
    while (g.heartClock >= every) {
      g.heartClock -= every;
      this.spill(owner, mx, my, g.kind === 'smooch' ? 2 : 3, g.kind === 'smooch' ? 170 : 120, g.kind === 'makeout', g.kind === 'smooch');
    }
    const tier = this.tier(t);
    if (g.kind === 'makeout' && !g.midDone && now - g.born >= MAKEOUT_MS / 2) {
      g.midDone = true;
      this.hit(owner, t, MAKEOUT_DMG * 0.4 * MAKEOUT_TIER[tier]);
    }
    if (now < g.until) return;
    s.grab = null;
    if (g.kind === 'smooch') {
      this.hit(owner, t, SMOOCH_DMG * 0.7 * (1 + SMOOCH_TIER * tier));
      // The throw comes from the sim that decides it (`rmc-fl` tells a victim on another machine).
      if (this.simulates(owner)) this.fling(owner, t, g.ang, THROW_DIST);
      this.sfx(owner, 'whoosh', t.x, 1, 0.5);
      return;
    }
    // Make-out: the big finish, or the swoon.
    if (this.simulates(owner) && t.hp / t.maxHp < this.swoonHp(owner) && !(t as unknown as { boss?: unknown }).boss) {
      this.addFx(owner, 'swoon', t.x, t.y);
      this.sfx(owner, 'holy-chord', t.x, 1.4, 0.7);
      if (t === this.api.npc) this.relay(owner, 'rmc-sw');
      this.hit(owner, t, t.hp + 999, { trueDamage: true }, true);
      return;
    }
    this.hit(owner, t, MAKEOUT_DMG * 0.6 * MAKEOUT_TIER[tier]);
    if (this.simulates(owner)) this.fling(owner, t, g.ang, LAUNCH_DIST);
  }

  /** Throw a body along `ang` — moved by the machine that owns it. */
  private fling(owner: Owner, t: Fighter, ang: number, dist: number): void {
    if (!this.alive(t)) return;
    if (!this.owns(t)) {
      if (t === this.api.npc) this.relay(owner, `rmc-fl:${ang.toFixed(3)}:${Math.round(dist)}`);
      return;
    }
    const v = this.victim(t, owner);
    const to = this.clampToArena(t.x + Math.cos(ang) * dist, t.y + Math.sin(ang) * dist);
    v.fling = { fromX: t.x, fromY: t.y, toX: to.x, toY: to.y, born: this.now };
  }

  private tickChocs(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    const chocR = splashOf(this.fighter(owner), CHOC_R);
    const keep: Choc[] = [];
    for (const c of s.chocs) {
      if (now - c.born < CHOC_FLIGHT_MS) { keep.push(c); continue; }
      // Burst.
      this.addFx(owner, 'burst', c.x1, c.y1, 0, 0);
      s.puddles.push({ x: c.x1, y: c.y1, born: now, seed: c.seed });
      if (c.kind % 2 === 0) this.sfx(owner, 'slime-splat', c.x1, 1.3, 0.35);
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - c.x1, t.y - c.y1) > chocR + this.bodyR(t) * 0.5) continue;
        this.hit(owner, t, CHOC_DMG, { aoe: true });
        const v = this.victim(t, owner);
        v.goo.push(now + GOO_MS * t.statusDurMult);
        v.goo.sort((a, b) => b - a);
        const cap = this.focus(owner, 'chocolatier') ? CHOCOLATIER_STACKS : GOO_MAX_STACKS;
        if (v.goo.length > cap) v.goo.length = cap;
      }
    }
    s.chocs = keep;
    s.puddles = s.puddles.filter((p) => now - p.born < this.puddleMs(owner));
    if (!this.focus(owner, 'chocolatier')) return;
    // Standing in a puddle: nothing wears off, and a clean pair of shoes gets one stack.
    for (const t of this.targetsOf(owner)) {
      if (!s.puddles.some((p) => Math.hypot(t.x - p.x, t.y - p.y) < chocR * 0.7 + this.bodyR(t) * 0.5)) continue;
      const v = this.victim(t, owner);
      const until = now + CHOCOLATIER_CLING_MS;
      v.goo = v.goo.length ? v.goo.map((u) => Math.max(u, until)) : [until];
    }
  }

  private tickHearts(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const now = this.now;
    const grabbed = s.grab?.target;
    s.hearts = s.hearts.filter((h) => {
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.vx *= 0.96;
      h.vy = h.vy * 0.96 - 20 * dt;
      if (h.hits && this.simulates(owner)) {
        for (const t of this.targetsOf(owner)) {
          if (t === grabbed || h.hits.has(t)) continue;
          if (Math.hypot(t.x - h.x, t.y - h.y) > this.bodyR(t) + 6) continue;
          h.hits.add(t);
          this.hit(owner, t, KISS_HEART_DMG);
        }
      }
      return now - h.born < h.life;
    });
  }

  // ── The date ───────────────────────────────────────────────────────────────

  private tickDate(owner: Owner): void {
    const s = this.side(owner);
    const d = s.date;
    if (!d) return;
    const f = this.fighter(owner);
    const t = d.target;
    const now = this.now;
    if (!this.alive(f) || !this.alive(t)) { s.date = null; return; }
    // Both are frozen at the table.
    if (owner === 'npc' && this.owns(f)) { this.hold(f, 80); f.applyDisarm(120); }
    if (this.owns(t)) { this.hold(t, 80); t.applyDisarm(120); }
    if (d.phase === 'outro') {
      if (now - d.phaseAt >= OUTRO_MS) s.date = null;
      return;
    }
    if (d.spectator) {
      // Watching the caster's machine: answers arrive by `rmc-ans`. Keep the clock moving, with slack.
      if (d.phase === 'intro' && now - d.phaseAt >= INTRO_MS) this.ask(d, 0);
      else if (d.phase === 'reveal' && now - d.phaseAt >= REVEAL_MS) this.nextQuestion(owner);
      else if (d.phase === 'ask' && now - d.phaseAt >= ASK_MS + 2500) this.answer(owner, -1);
      if (now - d.born > 60000) s.date = null;
      return;
    }
    if (d.phase === 'intro') {
      if (now - d.phaseAt >= INTRO_MS) this.ask(d, 0);
      return;
    }
    if (d.phase === 'ask') {
      if (owner === 'npc' && now >= d.botPickAt) {
        const q = d.script.questions[d.qi];
        const p = 0.3 + 0.13 * Phaser.Math.Clamp(this.api.npcLevel, 0, 4);
        let pick = q.correct;
        if (Math.random() > p) {
          const wrong = q.options.map((_, i) => i).filter((i) => i !== q.correct);
          pick = wrong[Math.floor(Math.random() * wrong.length)];
        }
        this.answer(owner, pick);
      } else if (now - d.phaseAt >= ASK_MS) {
        this.answer(owner, -1);
      }
      return;
    }
    if (d.phase === 'reveal' && now - d.phaseAt >= REVEAL_MS) this.nextQuestion(owner);
  }

  private ask(d: DateState, qi: number): void {
    d.phase = 'ask';
    d.qi = qi;
    d.picked = -1;
    d.phaseAt = this.now;
    // The bot reads, thinks, and answers (faster on higher difficulties).
    const lvl = Phaser.Math.Clamp(this.api.npcLevel, 0, 4);
    d.botPickAt = this.now + 1500 + Math.random() * (2600 - lvl * 300);
  }

  /** An answer (`-1` = time ran out). Relayed so the date on the other machine follows. */
  private answer(owner: Owner, pick: number): void {
    const d = this.side(owner).date;
    if (!d || d.phase !== 'ask') return;
    const q = d.script.questions[d.qi];
    d.picked = pick;
    d.right[d.qi] = pick === q.correct;
    d.phase = 'reveal';
    d.phaseAt = this.now;
    const f = this.fighter(owner);
    if (d.right[d.qi]) {
      this.spill(owner, d.target.x, d.target.y - 10, 5, 90, false, false);
      this.sfx(owner, 'crystal-chime', f.x, 1.5, 0.5);
    } else {
      this.addFx(owner, 'broken', d.target.x, d.target.y - 30);
      this.sfx(owner, 'ui-denied', f.x, 0.9, 0.45);
    }
    if (!d.spectator) this.relay(owner, `rmc-ans:${d.qi}:${pick}`);
  }

  private nextQuestion(owner: Owner): void {
    const d = this.side(owner).date;
    if (!d) return;
    if (d.qi + 1 < Math.min(DATE_QUESTIONS, d.script.questions.length)) { this.ask(d, d.qi + 1); return; }
    // The verdict, and the blow that comes with it.
    d.phase = 'outro';
    d.phaseAt = this.now;
    const right = d.right.filter(Boolean).length;
    const tier = this.tier(d.target);
    d.tier = tier;
    if (!d.spectator) this.hit(owner, d.target, DATE_DMG[right] * (1 + DATE_TIER * tier));
    if (right >= 3) {
      this.addFx(owner, 'swoon', d.target.x, d.target.y);
      this.spill(owner, d.target.x, d.target.y, 6 + right * 3, 200, true, false);
      this.sfx(owner, 'holy-chord', d.target.x, 1.2, 0.6);
    } else {
      this.addFx(owner, 'broken', d.target.x, d.target.y - 20);
      this.sfx(owner, 'curse-cast', d.target.x, 1.4, 0.4);
    }
  }

  /** The menu guard (hits at 5%) while you sit at the table — only on bodies this machine owns. */
  private syncGuards(): void {
    const want = new Set<Fighter>();
    for (const o of BOTH) {
      const d = this.side(o).date;
      const f = this.fighter(o);
      if (d && this.alive(f) && this.owns(f)) want.add(f);
    }
    for (const f of this.guarded) if (!want.has(f)) { f.setMenuGuard('romance-date', false); this.guarded.delete(f); }
    for (const f of want) if (!this.guarded.has(f)) { f.setMenuGuard('romance-date', true); this.guarded.add(f); }
  }

  private tickEffects(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.fx = s.fx.filter((e) => now - e.born < (e.kind === 'swoon' ? 900 : e.kind === 'muzzle' ? 140 : 480));
    s.streaks = s.streaks.filter((e) => now - e.born < 320);
  }

  /** Blush tiers and what they do, goo, flings and spares — on everyone a Passion user is fighting. */
  private tickVictims(): void {
    const now = this.now;
    const dtMs = this.api.scene.game.loop.delta;
    const touched = new Set<Fighter>();
    const mark = (f: Fighter): void => { this.marked.add(f); touched.add(f); };

    for (const owner of BOTH) {
      if (!this.isRomance(owner)) continue;
      const me = this.fighter(owner);
      if (!this.alive(me)) continue;
      for (const t of this.targetsOf(owner)) {
        const tier = this.tier(t);
        if (tier > 0 || this.victims.has(t)) this.victim(t, owner);
        // They deal Passion less: in a duel on the Passion user's side; in Invasion on the husk.
        if (this.api.isInvasion) { t.romanceOutgoingMult = DEALT[tier]; mark(t); }
        else if (owner === 'player' ? t === this.api.npc : true) { me.romanceIncomingMult = DEALT[tier]; mark(me); }
      }
    }

    for (const [f, v] of this.victims) {
      if (!this.alive(f)) { this.victims.delete(f); continue; }
      const sim = this.simulates(v.by);
      const tier = this.isRomance(v.by) ? this.tier(f) : 0;
      // Goo DoT: each stack ticks, stronger the more vulnerable they are.
      v.goo = v.goo.filter((u) => now < u);
      if (v.goo.length && sim) {
        v.gooTick += dtMs;
        while (v.gooTick >= GOO_TICK_MS) {
          v.gooTick -= GOO_TICK_MS;
          this.hit(v.by, f, (GOO_DPS + GOO_DPS_TIER * tier) * v.goo.length * (GOO_TICK_MS / 1000), { dot: true }, true);
        }
      } else if (!v.goo.length) v.gooTick = 0;
      // Tier 3: they bleed out.
      if (tier >= 3 && sim) {
        v.bleedTick += dtMs;
        while (v.bleedTick >= BLEED_TICK_MS) {
          v.bleedTick -= BLEED_TICK_MS;
          this.hit(v.by, f, f.maxHp * BLEED_PCT * (BLEED_TICK_MS / 1000), { dot: true }, true);
        }
      } else v.bleedTick = 0;
      // Tier 3 and their Passion nearly dead: they cannot bring themselves to attack.
      const lover = this.fighter(v.by);
      if (tier >= 3 && this.alive(lover) && lover.hp / lover.maxHp < SPARE_HP && now >= v.spareReadyAt) {
        v.spareUntil = now + SPARE_MS;
        v.spareReadyAt = now + SPARE_CD_MS;
        this.sfx(v.by, 'crystal-chime', f.x, 0.8, 0.5);
      }
      if (now < v.spareUntil && this.owns(f)) {
        f.applyDisarm(120);
        // Husks attack by walking into you: they stand and stare instead.
        if (this.api.isInvasion && f !== this.api.player) this.hold(f, 120);
      }
      // Flung by a kiss or a make-out.
      if (v.fling) {
        const k = (now - v.fling.born) / FLING_MS;
        if (k >= 1 || !this.owns(f)) v.fling = null;
        else {
          const e = 1 - (1 - k) * (1 - k);
          this.hold(f, 60);
          this.place(f, v.fling.fromX + (v.fling.toX - v.fling.fromX) * e, v.fling.fromY + (v.fling.toY - v.fling.fromY) * e);
        }
      }
      const fighting = this.isRomance(v.by) && this.alive(lover);
      if (!v.goo.length && !v.fling && now >= v.spareUntil && (!fighting || tier === 0)) this.victims.delete(f);
    }

    for (const f of this.marked) {
      if (touched.has(f)) continue;
      f.romanceIncomingMult = 1;
      f.romanceOutgoingMult = 1;
      this.marked.delete(f);
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    gg.clear();
    ag.clear();
    const now = this.now;
    const t = this.t;

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      const f = this.fighter(owner);

      for (const p of s.puddles) {
        const k = (now - p.born) / this.puddleMs(owner);
        const a = Math.min(1, (1 - k) * 3) * Math.min(1, (now - p.born) / 120);
        drawGoo(gg, col, p.x, p.y, splashOf(this.fighter(owner), CHOC_R) * 0.7, a, p.seed, t);
      }
      for (const st of s.streaks) drawDashStreak(gg, col, st.x0, st.y0, st.x1, st.y1, (now - st.born) / 320, st.seed);
      if (s.dash && this.alive(f)) drawDashStreak(gg, col, s.dash.fromX, s.dash.fromY, f.x, f.y, 0, s.dash.born);
      for (const c of s.chocs) {
        const k = Phaser.Math.Clamp((now - c.born) / CHOC_FLIGHT_MS, 0, 1);
        if (now < c.born) continue;
        const x = c.x0 + (c.x1 - c.x0) * k;
        const y = c.y0 + (c.y1 - c.y0) * k;
        drawChocolate(ag, col, x, y, Math.sin(k * Math.PI) * 70, k * 6 + c.seed, c.kind);
      }
      for (const b of s.bites) drawBiteHeart(ag, col, b.x, b.y, Math.atan2(b.vy, b.vx), t, b.seed);
      for (const e of s.fx) {
        if (e.kind === 'bite') drawBiteHit(ag, col, e.x, e.y, (now - e.born) / 480, e.close, e.seed);
        else if (e.kind === 'burst') drawChocoBurst(ag, col, e.x, e.y, splashOf(this.fighter(owner), CHOC_R), (now - e.born) / 480, e.seed);
        else if (e.kind === 'swoon') drawSwoon(ag, col, e.x, e.y, (now - e.born) / 900, e.seed);
        else if (e.kind === 'muzzle') drawMuzzle(ag, col, e.x, e.y, e.ang, (now - e.born) / 140);
        else drawBroken(ag, col, e.x, e.y, (now - e.born) / 480);
      }
      if (s.grab && this.alive(f) && this.alive(s.grab.target)) {
        const g = s.grab;
        const mx = (f.x + g.target.x) / 2;
        const my = (f.y + g.target.y) / 2;
        if (g.kind === 'smooch') drawKiss(ag, col, mx, my - 4, t, 1);
        else drawFedoraScreen(ag, col, mx, my, g.ang, t, Math.min(1, (now - g.born) / 150));
      }
      for (const h of s.hearts) {
        const a = Math.min(1, (1 - (now - h.born) / h.life) * 2.5);
        drawFlyingHeart(ag, col, h.x, h.y, h.s, h.rot, a, h.deep);
      }
      if (s.date && this.alive(f) && this.alive(s.date.target)) {
        drawDateBubble(gg, col, f.x, f.y, s.date.target.x, s.date.target.y, t, Math.min(1, (now - s.date.born) / 300));
      }
    }

    for (const [f, v] of this.victims) {
      if (!f.visible || f.alpha <= 0.1) continue;
      const col = this.col(v.by);
      const r = this.bodyR(f);
      const tier = this.isRomance(v.by) ? this.tier(f) : 0;
      drawBlush(ag, col, f.x, f.y, r, tier, t, 1);
      if (v.goo.length) drawGooed(ag, col, f.x, f.y, r, v.goo.length, t, Math.min(1, (Math.max(...v.goo) - now) / 300));
      if (now < v.spareUntil) drawSpare(ag, col, f.x, f.y, r, t, Math.min(1, (v.spareUntil - now) / 300));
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
      const making = s.grab?.kind === 'makeout';
      av.setHold(s.grab ? (making ? 'brace' : 'draw') : s.date ? 'behind' : null, ang);
      if (av instanceof RomanceAvatar) {
        av.hatOff = making;
        av.gunAway = !!s.grab || !!s.date;
      }
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── The dating-sim overlay (whenever the local player is at the table) ─────

  private localDate(): { owner: Owner; d: DateState } | null {
    const pd = this.sides.player.date;
    if (pd) return { owner: 'player', d: pd };
    const nd = this.sides.npc.date;
    if (nd && nd.target === this.api.player) return { owner: 'npc', d: nd };
    return null;
  }

  private openOverlay(d: DateState): Overlay {
    const scene = this.api.scene;
    const font = 'Georgia, serif';
    const mk = (size: number, color: string, bold = false): Phaser.GameObjects.Text =>
      scene.add.text(0, 0, '', { fontFamily: font, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal' }).setDepth(48);
    const tex = ELEMENT_TEXTURES[d.target.element?.id ?? ''];
    const img = tex && scene.textures.exists(tex) ? scene.add.image(0, 0, tex).setDepth(46).setScale(1.35) : null;
    const o: Overlay = {
      gfx: scene.add.graphics().setDepth(45),
      top: scene.add.graphics().setDepth(47),
      img,
      name: mk(15, '#ffd6e8', true),
      line: mk(14, '#ffffff').setWordWrapWidth(500),
      hint: mk(12, '#c2306e').setOrigin(0.5, 0),
      opts: [0, 1, 2, 3].map(() => mk(13, '#3a1030').setWordWrapWidth(225).setOrigin(0, 0.5)),
      key: '',
      date: d,
      openedAt: this.now,
      hover: -1,
    };
    return o;
  }

  private closeOverlay(): void {
    const o = this.overlay;
    if (!o) return;
    o.gfx.destroy();
    o.top.destroy();
    o.img?.destroy();
    o.name.destroy();
    o.line.destroy();
    o.hint.destroy();
    for (const t of o.opts) t.destroy();
    this.overlay = null;
  }

  private updateOverlay(): void {
    const ld = this.localDate();
    if (!ld) { this.closeOverlay(); return; }
    if (this.overlay && this.overlay.date !== ld.d) this.closeOverlay();
    if (!this.overlay) this.overlay = this.openOverlay(ld.d);
    const o = this.overlay;
    const d = ld.d;
    const col = this.col(ld.owner);
    const view = this.api.scene.cameras.main.worldView;
    const cx = view.centerX;
    const cy = view.centerY;
    const open = Math.min(1, (this.now - o.openedAt) / 280);
    const q = d.script.questions[d.qi];
    const asking = d.phase === 'ask' || d.phase === 'reveal';
    const plates = asking ? datePlates(cx, cy) : [];
    const interactive = ld.owner === 'player' && !d.spectator && d.phase === 'ask';
    o.hover = -1;
    if (interactive) {
      const p = this.api.pointer;
      o.hover = plates.findIndex((pl) => p.worldX >= pl.x && p.worldX <= pl.x + pl.w && p.worldY >= pl.y && p.worldY <= pl.y + pl.h);
    }
    const timer = d.phase === 'ask' ? 1 - (this.now - d.phaseAt) / ASK_MS : d.phase === 'intro' ? 1 - (this.now - d.phaseAt) / INTRO_MS : 0;
    const hearts = Array.from({ length: DATE_QUESTIONS }, (_, i) => !!d.right[i]);
    o.gfx.clear();
    drawDateFrame(o.gfx, col, view, cx, cy, this.t, open, hearts, DATE_QUESTIONS, timer, plates, o.hover,
      d.phase === 'reveal' ? d.picked : -1, q?.correct ?? -1, d.phase === 'reveal');

    const y0 = cy - 185 - 10 + (1 - open) * 40;
    const ready = open >= 0.9;
    // The date's face, blushing by tier.
    const tier = d.phase === 'outro' ? d.tier : this.tier(d.target);
    if (o.img) o.img.setPosition(cx, y0 + 105).setVisible(ready);
    o.top.clear();
    if (ready) {
      drawBlush(o.top, col, cx, y0 + 105, 30, Math.max(1, tier), this.t, 1);
      if (d.phase === 'reveal' && d.right[d.qi]) fancyHeart(o.top, col, cx + 40, y0 + 80, 9 + Math.sin(this.t * 10), 0, 1, ROMANCE.bow, ROMANCE.bowDark);
      if (d.phase === 'reveal' && !d.right[d.qi]) drawBroken(o.top, col, cx + 40, y0 + 80, 0.2);
    }
    // Text.
    const key = `${d.phase}:${d.qi}`;
    if (key !== o.key) {
      o.key = key;
      const right = d.right.filter(Boolean).length;
      o.name.setText(d.script.name);
      o.line.setText(d.phase === 'intro' ? d.script.intro : d.phase === 'outro' ? DATE_VERDICT[right] : `"${q.line}"`);
      plates.forEach((_, i) => o.opts[i].setText(q?.options[i] ?? ''));
      for (let i = plates.length; i < 4; i++) o.opts[i].setText('');
      o.hint.setText(d.phase === 'intro'
        ? (ld.owner === 'player' && !d.spectator ? 'Click when you are ready.' : '')
        : d.phase === 'outro' ? `${right} / ${DATE_QUESTIONS}` : '');
    }
    o.name.setPosition(cx - 290 + 40, y0 + 160).setVisible(ready);
    o.line.setPosition(cx - 290 + 40, y0 + 180).setVisible(ready);
    plates.forEach((pl, i) => o.opts[i].setPosition(pl.x + 30, pl.y + pl.h / 2).setVisible(ready));
    o.hint.setPosition(cx, y0 + 260).setVisible(ready);
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  /** The player's keys. During a date: clicks (or 1–4) answer. */
  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isRomance('player')) { this.ptrWas = false; return; }
    const p = this.api.player;
    if (!this.alive(p)) return;
    const s = this.sides.player;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const down = pointer.leftButtonDown();
    const rising = down && !this.ptrWas;
    this.ptrWas = down;

    if (s.date) {
      const d = s.date;
      if (d.phase === 'intro' && rising) { this.ask(d, 0); return; }
      if (d.phase !== 'ask') return;
      if (!this.numKeys) {
        const kb = this.api.scene.input.keyboard;
        this.numKeys = kb ? ['ONE', 'TWO', 'THREE', 'FOUR'].map((k) => kb.addKey(k, false)) : [];
      }
      const keyPick = this.numKeys.findIndex((k) => just(k));
      if (keyPick >= 0) { this.answer('player', keyPick); return; }
      if (rising && this.overlay && this.overlay.hover >= 0) this.answer('player', this.overlay.hover);
      return;
    }
    if (s.dash || s.grab) return;

    if (down) p.castAbility(ROMANCE_ID.bite, ctx());
    if (just(eKey)) p.castAbility(ROMANCE_ID.smooch, ctx());
    if (just(rKey)) p.castAbility(ROMANCE_ID.chocolates, ctx());
    if (just(fKey)) {
      if (this.canMakeout('player')) p.castAbility(ROMANCE_ID.makeout, ctx());
      else if (p.getCooldownRatio(ROMANCE_ID.makeout) >= 1) this.sfx('player', 'ui-denied', p.x, 1, 0.4);
    }
    if (just(qKey)) {
      if (this.dateTarget('player')) p.castAbility(ROMANCE_ID.shot, ctx());
      else this.sfx('player', 'ui-denied', p.x, 1, 0.4);
    }
  }

  /** Dashing: the dash's velocity. Kissing, on a date, grabbed or flung: held. */
  playerVelocity(_speed: number): { vx: number; vy: number } | null {
    if (this.isPlayerControlLost()) return { vx: 0, vy: 0 };
    if (!this.isRomance('player')) return null;
    const s = this.sides.player;
    if (s.grab || s.date) return { vx: 0, vy: 0 };
    const d = s.dash;
    if (!d) return null;
    const sp = d.dist / (d.ms / 1000);
    return { vx: Math.cos(d.ang) * sp, vy: Math.sin(d.ang) * sp };
  }

  isPlayerControlLost(): boolean {
    const me = this.api.player;
    if (!me) return false;
    const v = this.victims.get(me);
    if (v?.fling) return true;
    return BOTH.some((o) => this.side(o).grab?.target === me || this.side(o).date?.target === me);
  }

  locksNpc(_time: number): boolean {
    const n = this.api.npc;
    if (this.isRomance('npc') && this.simulates('npc')) {
      const s = this.sides.npc;
      if (s.dash || s.grab || s.date) return true;
    }
    const v = this.victims.get(n);
    if (v?.fling) return true;
    return BOTH.some((o) => this.side(o).grab?.target === n || this.side(o).date?.target === n);
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    const p = this.api.player;
    if (abilityId === ROMANCE_ID.shot && s.date) return Math.max(0, 1 - (time - s.date.born) / 40000);
    // Make-out greys out until there is a vulnerable enough date in reach.
    if (abilityId === ROMANCE_ID.makeout && this.isRomance('player') && p.getCooldownRatio(ROMANCE_ID.makeout) >= 1 && !this.canMakeout('player')) return 0;
    return null;
  }

  /** Online pseudo-casts: anything `rmc-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('rmc-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const s = this.sides.npc;
    const me = this.api.player;
    const caster = this.api.npc;
    switch (parts[0]) {
      case 'rmc-grab':
        if (this.alive(me) && this.alive(caster)) {
          const kind = parts[1] === 'm' ? 'makeout' : 'smooch';
          const ang = Math.atan2(me.y - caster.y, me.x - caster.x);
          s.dash = null;
          s.grab = { kind, target: me, born: this.now, until: this.now + (kind === 'smooch' ? SMOOCH_KISS_MS : MAKEOUT_MS), ang, heartClock: 0, midDone: true };
        }
        break;
      case 'rmc-fl':
        s.grab = null;
        if (this.alive(me)) this.fling('npc', me, Math.PI - n(1), n(2));
        break;
      case 'rmc-sw':
        s.grab = null;
        if (this.alive(me)) this.addFx('npc', 'swoon', me.x, me.y);
        break;
      case 'rmc-sim':
        if (this.alive(me)) this.startDate('npc', me, n(1), true);
        break;
      case 'rmc-ans': {
        const d = s.date;
        if (!d) break;
        const qi = n(1);
        if (d.phase !== 'ask' || d.qi !== qi) this.ask(d, qi);
        this.answer('npc', n(2));
        break;
      }
      default:
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Vulnerable → Make-out: F only exists at tier 2+; under 15% it is a swoon kill — take it first.
  //   Vulnerable → Shoot Your Shot: the date's blow grows with the tier — sit them down at tier 2+.
  //   Vulnerable → Smooch / Chocolates: both scale with the tier; spend them once the blush shows.
  //   Smooch → Chocolates: the fling lands them at chocolate range — lob the box after the throw.
  //   Chocolatier focus: the box is the weapon — lob it whenever they stand in its ring.
  //   Love Bite: the heart pays for accuracy — aim at the centre (the difficulty's error does the rest).

  /** The F finisher is live: a swoon (under 15%) in reach. */
  npcSwoonReady(t: Fighter): boolean {
    return this.tier(t) >= this.makeoutTier('npc') && t.hp / t.maxHp < this.swoonHp('npc') && this.canMakeout('npc');
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const s = this.sides.npc;
    if (s.dash || s.grab || s.date) return null;
    const tier = this.tier(t);

    if (!b.skipSpecials) {
      if (this.npcSwoonReady(t)) { const c = cast(ROMANCE_ID.makeout, t.x, t.y); if (c) return c; }
      if (tier >= this.makeoutTier('npc') && this.canMakeout('npc')) { const c = cast(ROMANCE_ID.makeout, t.x, t.y); if (c) return c; }
      if (tier >= 2 && b.dist < DATE_RANGE) { const c = cast(ROMANCE_ID.shot, t.x, t.y); if (c) return c; }
      if (tier >= 1 && b.dist < SMOOCH_DASH + 40) { const c = cast(ROMANCE_ID.smooch, t.x, t.y); if (c) return c; }
      // Chocolates: at their landing ring — right after a throw, or once the blush shows.
      if (b.dist > CHOC_NEAR - 40 && b.dist < CHOC_FAR + 30 && (tier >= 1 || this.victims.get(t)?.fling || this.focus('npc', 'chocolatier'))) {
        const c = cast(ROMANCE_ID.chocolates, t.x, t.y);
        if (c) return c;
      }
      if (tier === 0 && b.dist < SMOOCH_DASH + 20) { const c = cast(ROMANCE_ID.smooch, t.x, t.y); if (c) return c; }
    }
    // Keep at pistol range.
    const want = 220;
    const a = Math.atan2(b.self.y - t.y, b.self.x - t.x);
    if (Math.abs(b.dist - want) > 50) b.moveToward(t.x + Math.cos(a) * want, t.y + Math.sin(a) * want, 20);
    if (b.dist < BITE_RANGE - 40) return cast(ROMANCE_ID.bite);
    return null;
  }
}

function closestOnSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): [number, number] {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const u = l2 > 0 ? Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
  return [ax + dx * u, ay + dy * u];
}

/** A heart that cracks in two and falls apart: a wrong answer, a bad date. */
function drawBroken(g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, k: number): void {
  const a = 1 - Math.min(1, k);
  const sep = 2 + k * 10;
  const drop = k * 10;
  heart(g, x - sep, y + drop, 9, -0.25 - k * 0.4, col(ROMANCE.pinkDeep), a);
  heart(g, x + sep, y + drop, 9, 0.25 + k * 0.4, col(ROMANCE.pinkDeep), a);
  g.lineStyle(2, col(ROMANCE.shirt), a);
  g.beginPath();
  g.moveTo(x, y - 8 + drop);
  g.lineTo(x - 3, y - 3 + drop);
  g.lineTo(x + 2, y + 1 + drop);
  g.lineTo(x - 1, y + 7 + drop);
  g.strokePath();
}
