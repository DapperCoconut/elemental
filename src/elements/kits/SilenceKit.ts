import type { AbilityCharges } from '../../data/AbilityTags';
import Phaser from 'phaser';
import { Fighter, DamageOpts, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  SilenceAvatar, SilenceColorFn, SIL,
  drawBullet, drawDashStreak, drawDetonation, drawDrop, drawExecRing, drawExecTally, drawFocusAura, drawMuzzle,
  drawSanctuary, drawSlices, drawStab, drawStain,
} from './SilenceVisuals';
import { SilenceLens } from './SilenceLens';
import { RelicEffect, SilenceRelics } from './SilenceRelic';
import { KillWay, SilenceContracts } from './SilenceContracts';
import { SilenceOppression } from './SilenceOppression';
import {
  drawClip, drawHushCharge, drawOppression, drawPanic, drawRestock, drawStrikePip, drawStrongStab, drawThrownKnife, drawWound,
} from './SilenceUpgradeVisuals';

const BOTH: Owner[] = ['player', 'npc'];

/** Silence's element id. `silence` is Fear's (Fear replaced the old Silence and kept its id). */
export const MUTE_ELEMENT_ID = 'mute';
export const MUTE_ID = {
  technique: 'mute-technique',
  hollow: 'mute-hollow',
  sanctuary: 'mute-sanctuary',
  focus: 'mute-focus',
  muffle: 'mute-muffle',
};

// ── Technique (Click) ─────────────────────────────────────────────────────────
/** An enemy this close (centre to centre) gets the knife; anything farther gets a bullet. */
const MELEE_R = 92;
const STAB_REACH = 74;
const STAB_HALF = 1.0;
const STAB_DMG = 16;
const BULLET_SPEED = 920;
const BULLET_RANGE = 620;
const BULLET_DMG = 8;

// ── Hollow Point (E) ──────────────────────────────────────────────────────────
const LOAD_MS = 1500;
const ROUNDS = 5;
const HOLLOW_DMG = 9;
const MARK_MS = 5000;
/** A marked target takes this much from the knife. */
const MARK_MELEE_MULT = 2;

// ── Sanctuary (R) ─────────────────────────────────────────────────────────────
const SANCT_R = 140;
const SANCT_MS = 8000;
/** Silence is refreshed this far ahead while a body stands inside. */
const SILENCE_TICK_MS = 300;

// ── Deadly Focus (F) ──────────────────────────────────────────────────────────
const FOCUS_MAX = 20;
/** Each stack: this much more damage from the Silence user to the focused target. */
const FOCUS_PER = 0.03;
/** While the target keeps being hit, the aura also builds on its own this often. */
const FOCUS_TICK_MS = 1500;
const FOCUS_WARM_MS = 4000;
/** Detonation damage by how many effects are on the target: up to three, five with Blade Stance and Aftershock. */
const DET_DMG = [0, 14, 32, 64, 80, 95];
/** Extra detonation damage per Deadly Focus stack. */
const DET_FOCUS_PER = 1;
const DET_RANGE = 700;
const DET_FX_MS = 600;

// ── Muffle (Q) ────────────────────────────────────────────────────────────────
/** An enemy this close: the dash and execution. Otherwise the barrage. */
const CLOSE_R = 170;
const BARRAGE_N = 15;
const BARRAGE_GAP_MS = 90;
const BARRAGE_SPREAD = 0.07;
const BARRAGE_DMG = 4;
const SLICE_DMG = 5;
const SLICE_MAX = 15;
const DASH_PX = 210;
const DASH_MS = 220;
const EXEC_RINGS = 5;
const RING_FIRST_DELAY_MS = 520;
const RING_DELAY_MS = 260;
const RING_MS = 640;
const RING_R0 = 96;
const RING_MARK_R = 26;
const RING_EARLY_MS = 160;
const RING_LATE_MS = 120;
const EXEC_STAB_DMG = 12;
/** A remote execution that never hears its end lets go after this long. */
const EXEC_MAX_MS = 7000;
const BLEED_MS = 8000;
/** While bleeding heavily, every bullet adds this much of the target's max HP… */
const BLEED_PCT = 0.03;
/** …but never more than this per bullet (bosses have a lot of HP). */
const BLEED_CAP = 18;
const BLEED_DROP_MS = 320;
const GREY_IN_MS = 260;
const GREY_FADE_MS = 1600;
const STAIN_MAX = 90;
const STAIN_LIFE_MS = 25000;

// Focuses
/** Back Alley: the knife goes looking for them. */
const ALLEY_MELEE_R = 160;
const ALLEY_STAB_DMG = 20;
const ALLEY_BULLET_DMG = 5;
const ALLEY_SANCT_MS = 5000;
/** Vow: the circle walks with you (its cooldown is in `stats`). */
const VOW_ROUNDS = 3;
/** Silencer: every bullet cuts, and the knife is only there to finish the sentence. */
const SILENCER_ROUNDS = 8;
const SILENCER_LOAD_MS = 800;
const SILENCER_STAB_DMG = 9;

// ── Upgrades ──────────────────────────────────────────────────────────────────
/** Suppressor (click): a second to screw on or off. */
const CAN_MS = 1000;
const CAN_SPEED = 1.5;
const CAN_DMG = 0.75;
const CAN_CD = 1.5;
const CAN_SILENCE_MS = 1000;
/** It cannot silence the same body again until this long after the last time, so nobody is shut out for good. */
const CAN_AGAIN_MS = 3000;
/** Blade Stance (E): Hollow Point with somebody in reach loads the knife instead. */
const STRIKES = 3;
const STRONG_BONUS = 10;
const STRONG_DASH = 95;
const STRONG_MS = 110;
const WOUND_MS = 6000;
/** Wounded: this much more from every bullet of the one who did it. */
const WOUND_MULT = 0.25;
/** Restock (R). */
const RESTOCK_DMG = 20;
const RESTOCK_R = 62;
const RESTOCK_MS = 170;
const RESTOCK_MUTE_MS = 3000;
/** A Vow's circle is always underfoot, so there the dash goes at the cursor and the circle comes along. */
const VOW_RESTOCK_PX = 170;
/** Aftershock (F): per effect detonated. */
const PANIC_BASE_MS = 3000;
const PANIC_PER_MS = 1000;
const PANIC_PER = 0.1;

// ── Hush (mastery, C) ─────────────────────────────────────────────────────────
export const HUSH_ID = 'mute-hush';
const HUSH_MS = 3000;
const HUSH_CHARGE_SPEED = 0.55;
const HUSH_SPEED = 0.72;
const SMG_CLIP = 40;
const SMG_GAP_MS = 80;
const SMG_DMG = 3;
const SMG_SPREAD = 0.075;
const SMG_RELOAD_MS = 3200;
/** A dozen bullets a second: each counts for this much of a bleed's bonus, and one in three builds the aura or cuts. */
const SMG_BLEED = 0.2;
const SMG_NTH = 3;
const FLURRY_GAP_MS = 120;
const FLURRY_DMG = 5;
const KNIFE_DMG = 14;
const KNIFE_SPEED = 980;
const KNIFE_RANGE = 800;
const KNIFE_CD_MS = 4000;
/** A bullet that has flown this far is a long shot, for contracts. */
const FAR_PX = 300;

const RELIC_COLORS = { E: 0xf0a030, R: 0x4a9cff, F: 0x38c878, Q: 0xc058ff };

const FX_MS = 260;

const FOCUS_IDS = ['mute-backalley', 'mute-vow', 'mute-silencer'];

interface Pt { x: number; y: number }
interface Bullet { x: number; y: number; vx: number; vy: number; traveled: number; hollow: boolean; barrage: boolean; can: boolean; smg: boolean }
interface ThrownKnife { x: number; y: number; vx: number; vy: number; traveled: number }
interface Quiet { phase: 'in' | 'on' | 'out'; since: number; clip: number; loadFrom: number; nextShot: number; nextStab: number; knifeAt: number; hits: number }
interface Step { kind: 'strong' | 'restock'; fx: number; fy: number; tx: number; ty: number; born: number; ms: number; ang: number; cut: Set<Fighter> }
interface Exec {
  victim: Fighter;
  start: number;
  ringFrom: number;
  ringAt: number;
  results: boolean[];
  /** Bot only: when it answers this ring (0 = it lets it go). */
  botPressAt: number;
  /** Only drawn here: the caster's machine plays it. */
  remote: boolean;
}
interface Focus { t: Fighter; stacks: number; lastHit: number; tickAt: number }
interface Fx { kind: 'stab' | 'muzzle' | 'det' | 'miss' | 'strong' | 'restock'; x: number; y: number; ang: number; born: number; seed: number; n: number; hollow: boolean }

interface Side {
  bullets: Bullet[];
  rounds: number;
  loadStart: number;
  loadUntil: number;
  sanct: { x: number; y: number; born: number; seed: number } | null;
  focus: Focus | null;
  barrage: { start: number; fired: number } | null;
  dash: { fx: number; fy: number; tx: number; ty: number; born: number } | null;
  exec: Exec | null;
  fx: Fx[];
  streaks: { x1: number; y1: number; x2: number; y2: number; born: number }[];
  /** Suppressor: whether it is on, and when the last change is finished. */
  can: boolean;
  canUntil: number;
  strikes: number;
  step: Step | null;
  /** This Sanctuary has already been gone back to. */
  restocked: boolean;
  quiet: Quiet | null;
  /** Last frame the quiet weapons were being used. */
  trigger: number;
  knives: ThrownKnife[];
}

const makeSide = (): Side => ({
  bullets: [], rounds: 0, loadStart: 0, loadUntil: 0, sanct: null, focus: null, barrage: null, dash: null, exec: null,
  fx: [], streaks: [], can: false, canUntil: 0, strikes: 0, step: null, restocked: false, quiet: null, trigger: -Infinity, knives: [],
});

interface Mark { by: Owner; until: number }
interface Panic { by: Owner; until: number; n: number }
interface Slices { by: Owner; n: number }
interface Bleed { by: Owner; until: number; dropAt: number }
interface Stain { x: number; y: number; r: number; born: number; seed: number }
interface Drop { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number }

/**
 * Silence (element id `mute`) — a black-and-white assassin with a dagger and a pistol. See
 * `src/elements/mute.ts` for the keys.
 *
 * - **Technique** — an enemy within reach gets the knife (16); anything farther a bullet (8).
 * - **Hollow Point** — 1.5s to load five white rounds: true damage, and a red-plus mark for 5s
 *   that doubles the knife against them.
 * - **Sanctuary** — the knife driven into the floor at your feet: an 8s circle drawn in black
 *   and white (`SilenceLens`) that silences every enemy inside (grey X; click only).
 * - **Deadly Focus** — passive: your damage builds a black-and-white aura on the target (+3%
 *   per stack, up to 20); hitting anyone else moves it. **F** detonates every mark on a target
 *   (hollow mark, silence, aura) — far harder the more of the three are on it.
 * - **Muffle** — far: root and fire fifteen bullets, each leaving a red slice; your next stab
 *   detonates them (5 each). Close: dash; catch someone and the world goes black and white
 *   while you play five closing timing rings (Air's) — every one answered is a stab and a
 *   red spurt of blood. Afterwards they bleed heavily: bullets add % max HP and spurt.
 *
 * Upgrades: **Suppressor** (right click: faster, unseen bullets that silence), **Blade Stance** (E up close: three strong
 * strikes that dash and wound), **Restock** (R again: back to the circle, loaded), **Aftershock** (F leaves panic, which
 * strengthens every other effect) and **Bounty Hunter** (`SilenceContracts`). Mastery: **Oppression**
 * (`SilenceOppression`) and **Hush** on C, the quiet weapons. Everything on a body shows as a gem in the golden relic
 * over its head (`SilenceRelic`).
 *
 * Online the owner's sim decides every hit; marks, slices, the aura, the execution and its
 * stabs travel to the victim as `mte-*` relays so they see them on themselves. Invasion: every
 * hit lands on husks; the npc slot is an ally and is never targeted.
 */
export interface SilenceApi extends KitArenaApi {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
}

export class SilenceKit implements KitModule {
  readonly id = MUTE_ELEMENT_ID;
  private api: SilenceApi;
  private readonly pcol: SilenceColorFn;
  private readonly ncol: SilenceColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  /** The blood on the floor and in the air: the two layers the black-and-white leaves red. */
  private bloodGfx: Phaser.GameObjects.Graphics | null = null;
  private dropGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private ringGfx: Phaser.GameObjects.Graphics | null = null;
  private lens: SilenceLens | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private marks = new Map<Fighter, Mark>();
  private slices = new Map<Fighter, Slices>();
  private bleeds = new Map<Fighter, Bleed>();
  private wounds = new Map<Fighter, Mark>();
  private panics = new Map<Fighter, Panic>();
  /** Suppressor: when each body can be silenced by it again. */
  private canAgain = new Map<Fighter, number>();
  /** Bodies a Sanctuary was silencing last frame, so walking in counts once. */
  private inside: Record<Owner, Set<Fighter>> = { player: new Set(), npc: new Set() };
  readonly relics = new SilenceRelics(() => this.api.scene);
  readonly contracts: SilenceContracts;
  readonly oppression: SilenceOppression;
  private rmbWas = false;
  private barMode = '';
  private botCanAt = 0;
  private holds = new Map<Fighter, number>();
  private stains: Stain[] = [];
  private drops: Drop[] = [];
  private greyFrom = 0;
  private greyEndAt = -Infinity;
  private ptrWas = false;
  private t = 0;

  constructor(api: SilenceApi) {
    this.api = api;
    this.contracts = new SilenceContracts({
      now: () => this.now, scene: () => api.scene, size: () => ({ w: api.width, h: api.height }),
      has: (o, slot) => this.up(o, slot), marks: (o) => this.targetsOf(o), alive: (f) => this.alive(f),
      heal: (o, n) => { this.fighter(o).heal(n); }, ult: (o, n) => this.fighter(o).addUltCharge(n),
      aura: (o, n) => this.giveAura(o, n),
      ready: (o) => { for (const id of [MUTE_ID.hollow, MUTE_ID.focus]) this.fighter(o).resetCooldown(id); },
      paid: (o, c) => this.sfx(o, c.extreme ? 'level-up' : 'money', this.fighter(o).x, 1, 0.6),
    });
    this.oppression = new SilenceOppression({
      now: () => this.now, fighter: (o) => this.fighter(o), bars: () => api.abilityBars,
      tell: (msg) => { if (api.isOnline && !api.isInvasion) api.broadcast(msg); },
      felt: (_o, foe, lv) => { this.sfx('player', 'hush', foe.x, 1.3, 0.25 + 0.3 * lv); },
    });
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private up(owner: Owner, slot: string): boolean { return this.isMute(owner) && this.api.hasUpgrade(owner, slot); }
  private mastered(owner: Owner): boolean { return this.isMute(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn()); }
  private hasHush(owner: Owner): boolean {
    return this.mastered(owner) && (owner === 'player' ? this.api.masteryBind('shift') : this.api.npcMasteryBind('shift')) === HUSH_ID;
  }
  private stat(owner: Owner, key: string, n = 1): void { if (owner === 'player') this.api.addMasteryStat(key, n); }
  /** Whether this side may use anything but its click right now. */
  private canCast(f: Fighter): boolean { return Date.now() >= Math.max(f.disarmedUntil, f.silencedUntil, f.chickenUntil); }
  /** The quiet weapons are out. */
  quietOn(owner: Owner): boolean { return this.side(owner).quiet?.phase === 'on'; }
  private suppressed(owner: Owner): boolean { const s = this.side(owner); return s.can && this.now >= s.canUntil && this.up(owner, 'click'); }

  private focused(owner: Owner, name: 'backalley' | 'vow' | 'silencer'): boolean { return this.api.hasFocus(owner, `mute-${name}`); }
  private meleeR(owner: Owner): number { return this.focused(owner, 'backalley') ? ALLEY_MELEE_R : MELEE_R; }
  private stabDmg(owner: Owner): number {
    return this.focused(owner, 'backalley') ? ALLEY_STAB_DMG : this.focused(owner, 'silencer') ? SILENCER_STAB_DMG : STAB_DMG;
  }
  private roundsMax(owner: Owner): number {
    return this.focused(owner, 'silencer') ? SILENCER_ROUNDS : this.focused(owner, 'vow') ? VOW_ROUNDS : ROUNDS;
  }
  private sanctMs(owner: Owner): number { return this.focused(owner, 'backalley') ? ALLEY_SANCT_MS : SANCT_MS; }

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): SilenceColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private isMute(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === MUTE_ELEMENT_ID : this.api.npcElementId === MUTE_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private owns(f: Fighter): boolean { return !f.netGhost; }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private clampToArena(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private place(f: Fighter, x: number, y: number): void {
    if (!this.owns(f)) return;
    const p = this.clampToArena(x, y);
    f.setPosition(p.x, p.y);
    (f.body as Phaser.Physics.Arcade.Body | null)?.updateFromGameObject?.();
  }

  /** Root a body for `ms` (its own machine holds it; the local player loses WASD through `isPlayerControlLost`). */
  private hold(f: Fighter, ms: number): void {
    if (!this.owns(f)) return;
    this.holds.set(f, Math.max(this.holds.get(f) ?? 0, this.now + ms));
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return Math.atan2(p.worldY - f.y, p.worldX - f.x);
    }
    const t = this.nearest(owner, f.x, f.y);
    return t ? Math.atan2(t.y - f.y, t.x - f.x) : f.facingAngle;
  }

  private nearest(owner: Owner, x: number, y: number, within = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bestD = within;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bestD) { bestD = d; best = t; }
    }
    return best;
  }

  private addFx(owner: Owner, kind: Fx['kind'], x: number, y: number, ang = 0, n = 0, hollow = false): void {
    this.side(owner).fx.push({ kind, x, y, ang, born: this.now, seed: Math.random() * 10, n, hollow });
  }

  private sil(owner: Owner): SilenceAvatar | null {
    const av = this.avatar(owner);
    return av instanceof SilenceAvatar ? av : null;
  }

  // ── Marks ──────────────────────────────────────────────────────────────────

  private isWounded(t: Fighter, by: Owner): boolean { const w = this.wounds.get(t); return !!w && w.by === by && this.now < w.until; }
  private panicOf(t: Fighter, by: Owner): Panic | null { const p = this.panics.get(t); return p && p.by === by && this.now < p.until ? p : null; }
  /** Panic makes every other effect of the one who caused it stronger. */
  private boost(t: Fighter, by: Owner): number { return 1 + PANIC_PER * (this.panicOf(t, by)?.n ?? 0); }

  private wound(owner: Owner, t: Fighter): void {
    this.wounds.set(t, { by: owner, until: this.now + WOUND_MS });
    this.contracts.note(owner, 'wound');
    this.sfx(owner, 'status-bleed', t.x, 1.2, 0.45);
    if (t === this.api.npc) this.relay(owner, 'mte-wd');
  }

  private giveAura(owner: Owner, n: number): void {
    const s = this.side(owner), me = this.fighter(owner);
    const t = s.focus?.t ?? this.nearest(owner, me.x, me.y);
    if (!t) return;
    if (!s.focus) s.focus = { t, stacks: 0, lastHit: this.now, tickAt: this.now + FOCUS_TICK_MS };
    s.focus.stacks = Math.min(FOCUS_MAX, s.focus.stacks + n);
    this.relayFocus(owner);
  }

  /** Silence from this side's own hand. */
  private silence(owner: Owner, t: Fighter, ms: number): void {
    t.silencedUntil = Math.max(t.silencedUntil, Date.now() + ms * this.boost(t, owner));
  }
  private noteSilence(owner: Owner): void { this.contracts.note(owner, 'silence'); this.stat(owner, 'silences'); }

  isMarked(t: Fighter, by: Owner): boolean {
    const m = this.marks.get(t);
    return !!m && m.by === by && this.now < m.until;
  }

  private sliceCount(t: Fighter, by: Owner): number {
    const s = this.slices.get(t);
    return s && s.by === by ? s.n : 0;
  }

  private isBleeding(t: Fighter, by?: Owner): boolean {
    const b = this.bleeds.get(t);
    return !!b && this.now < b.until && (by === undefined || b.by === by);
  }

  private focusStacks(owner: Owner, t: Fighter): number {
    const f = this.side(owner).focus;
    return f && f.t === t ? f.stacks : 0;
  }

  /** How many detonatable effects are on `t`: the hollow mark, silence, the aura, a wound, panic. */
  markCount(owner: Owner, t: Fighter): number {
    return (this.isMarked(t, owner) ? 1 : 0)
      + (Date.now() < t.silencedUntil ? 1 : 0)
      + (this.focusStacks(owner, t) > 0 ? 1 : 0)
      + (this.isWounded(t, owner) ? 1 : 0)
      + (this.panicOf(t, owner) ? 1 : 0);
  }

  private mark(owner: Owner, t: Fighter): void {
    const fresh = !this.isMarked(t, owner);
    this.marks.set(t, { by: owner, until: this.now + MARK_MS });
    if (fresh) this.sfx(owner, 'status-mark', t.x, 1.1, 0.45);
    if (t === this.api.npc) this.relay(owner, 'mte-mk');
  }

  private addSlice(owner: Owner, t: Fighter): void {
    const n = Math.min(SLICE_MAX, this.sliceCount(t, owner) + 1);
    this.slices.set(t, { by: owner, n });
    if (t === this.api.npc) this.relay(owner, `mte-sl:${n}`);
  }

  private relayFocus(owner: Owner): void {
    const f = this.side(owner).focus;
    this.relay(owner, `mte-fc:${f && f.t === this.api.npc ? f.stacks : 0}`);
  }

  /**
   * Every Silence hit on a body goes through here — and only on the sim that decides it. Deadly
   * Focus multiplies it and builds on the target; hitting someone else moves the aura to them.
   */
  private hit(owner: Owner, t: Fighter, dmg: number, opts: DamageOpts | undefined, way: KillWay, focus = true, builds = true): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    let amount = dmg * this.contracts.damageMult(owner);
    if (focus) {
      const s = this.side(owner);
      if (!s.focus || s.focus.t !== t) s.focus = { t, stacks: 0, lastHit: this.now, tickAt: this.now + FOCUS_TICK_MS };
      amount *= 1 + FOCUS_PER * this.boost(t, owner) * s.focus.stacks;
      s.focus.lastHit = this.now;
      if (builds) {
        s.focus.stacks = Math.min(FOCUS_MAX, s.focus.stacks + 1);
        this.relayFocus(owner);
      }
    }
    const ways: KillWay[] = [way];
    if (Date.now() < t.silencedUntil) ways.push('silenced');
    if (this.isWounded(t, owner)) ways.push('wounded');
    const n = Math.max(1, Math.round(amount));
    t.takeDamage(n, { source: f, sourceX: f.x, sourceY: f.y, ...opts });
    this.contracts.note(owner, 'damage', n);
    if (!this.alive(t)) this.contracts.noteKill(owner, t, ways);
  }

  // ── Blood ──────────────────────────────────────────────────────────────────

  private stain(x: number, y: number, r: number): void {
    this.stains.push({ x, y, r, born: this.now, seed: Math.random() * 10 });
    if (this.stains.length > STAIN_MAX) this.stains.shift();
  }

  /** A spurt of blood from (x, y) thrown along `ang`: drops that land as stains. */
  private spurt(x: number, y: number, ang: number, n: number, big = false): void {
    for (let i = 0; i < n; i++) {
      const a = ang + (Math.random() - 0.5) * (big ? 1.4 : 1);
      const sp = (big ? 140 : 90) + Math.random() * (big ? 200 : 120);
      this.drops.push({
        x, y, z: 14, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, vz: 80 + Math.random() * 160, r: 1.4 + Math.random() * (big ? 2.4 : 1.4),
      });
    }
    if (big) this.stain(x + Math.cos(ang) * 10, y + 14 + Math.sin(ang) * 6, 7 + Math.random() * 4);
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: the knife for anyone in reach, otherwise a bullet. */
  doTechnique(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    if (s.strikes > 0) {
      const t = this.nearest(owner, f.x, f.y, this.meleeR(owner) + STRONG_DASH);
      if (t) { this.strongStrike(owner, t); return; }
    }
    const near = this.nearest(owner, f.x, f.y, this.meleeR(owner));
    if (near) {
      const ang = Math.atan2(near.y - f.y, near.x - f.x);
      if (this.focused(owner, 'backalley')) this.lunge(owner, near, ang);
      this.stab(owner, ang);
    } else this.shoot(owner, Math.atan2(ty - f.y, tx - f.x));
  }

  /** Blade Stance: dash onto them, then the big cut. */
  private strongStrike(owner: Owner, t: Fighter): void {
    const f = this.fighter(owner), s = this.side(owner);
    s.strikes--;
    const ang = Math.atan2(t.y - f.y, t.x - f.x);
    const far = Math.min(STRONG_DASH, Math.max(0, Math.hypot(t.x - f.x, t.y - f.y) - this.bodyR(t) - this.bodyR(f) - 8));
    this.startStep(owner, 'strong', f.x + Math.cos(ang) * far, f.y + Math.sin(ang) * far, STRONG_MS, ang);
    this.relay(owner, `mte-bs:${s.strikes}`);
  }

  private startStep(owner: Owner, kind: Step['kind'], tx: number, ty: number, ms: number, ang: number): void {
    const f = this.fighter(owner), to = this.clampToArena(tx, ty);
    this.side(owner).step = { kind, fx: f.x, fy: f.y, tx: to.x, ty: to.y, born: this.now, ms, ang, cut: new Set() };
    this.avatar(owner)?.play('dash', ang);
    this.sfx(owner, 'dash', f.x, 1.3, 0.5);
  }

  private tickStep(owner: Owner): void {
    const s = this.side(owner), d = s.step;
    if (!d) return;
    const f = this.fighter(owner), k = Math.min(1, (this.now - d.born) / d.ms), e = Phaser.Math.Easing.Quadratic.Out(k);
    const x1 = f.x, y1 = f.y;
    if (this.owns(f)) {
      // Reset, not moved: a moved body carries the last frame's travel on past the end.
      const p = this.clampToArena(d.fx + (d.tx - d.fx) * e, d.fy + (d.ty - d.fy) * e);
      (f.body as Phaser.Physics.Arcade.Body).reset(p.x, p.y);
      this.hold(f, 40);
    }
    s.streaks.push({ x1, y1, x2: f.x, y2: f.y, born: this.now });
    if (d.kind === 'restock') this.restockCut(owner, d);
    if (k < 1) return;
    s.step = null;
    if (d.kind === 'strong') this.stab(owner, d.ang, true);
    else this.addFx(owner, 'restock', f.x, f.y);
  }

  /** Whether R would go back to the circle now. */
  canRestock(owner: Owner): boolean {
    const s = this.side(owner);
    return this.up(owner, 'r') && !!s.sanct && !s.restocked && !s.step && !s.dash && !s.barrage && !s.exec && !s.quiet && this.canCast(this.fighter(owner));
  }

  /** Restock (R again): back to the middle of the circle with a full gun, through whoever is in the way. */
  doRestock(owner: Owner, tx: number, ty: number): boolean {
    if (!this.canRestock(owner)) return false;
    const s = this.side(owner), f = this.fighter(owner);
    let to = { x: s.sanct!.x, y: s.sanct!.y - 8 };
    if (this.focused(owner, 'vow')) {
      const a = Math.atan2(ty - f.y, tx - f.x), d = Math.min(VOW_RESTOCK_PX, Math.hypot(tx - f.x, ty - f.y));
      to = { x: f.x + Math.cos(a) * d, y: f.y + Math.sin(a) * d };
    }
    this.restockNow(owner, to.x, to.y);
    // Its price: nothing but the click for a while.
    f.silencedUntil = Math.max(f.silencedUntil, Date.now() + RESTOCK_MUTE_MS);
    this.relay(owner, `mte-rs:${Math.round(to.x)}:${Math.round(to.y)}`);
    return true;
  }

  private restockNow(owner: Owner, x: number, y: number): void {
    const s = this.side(owner), f = this.fighter(owner);
    s.restocked = true;
    s.loadUntil = 0;
    s.rounds = this.roundsMax(owner);
    this.startStep(owner, 'restock', x, y, RESTOCK_MS, Math.atan2(y - f.y, x - f.x));
    this.sfx(owner, 'reload', f.x, 1.5, 0.6);
    this.sfx(owner, 'slash', f.x, 1.1, 0.5);
  }

  private restockCut(owner: Owner, d: Step): void {
    if (!this.simulates(owner)) return;
    const f = this.fighter(owner);
    for (const t of this.targetsOf(owner)) {
      if (d.cut.has(t) || Math.hypot(t.x - f.x, t.y - f.y) > splashOf(f, RESTOCK_R) + this.bodyR(t)) continue;
      if (!d.cut.size) this.contracts.note(owner, 'restock');
      d.cut.add(t);
      this.stabHit(owner, t, RESTOCK_DMG, Math.atan2(t.y - f.y, t.x - f.x));
      this.spurt(t.x, t.y, d.ang, 8, true);
    }
  }

  /** Back Alley: close the gap before the knife lands. */
  private lunge(owner: Owner, t: Fighter, ang: number): void {
    const f = this.fighter(owner);
    const gap = this.bodyR(t) + this.bodyR(f) + 12;
    if (Math.hypot(t.x - f.x, t.y - f.y) <= gap) return;
    const x1 = f.x;
    const y1 = f.y;
    this.place(f, t.x - Math.cos(ang) * gap, t.y - Math.sin(ang) * gap);
    this.side(owner).streaks.push({ x1, y1, x2: f.x, y2: f.y, born: this.now });
    this.sfx(owner, 'dash', f.x, 1.4, 0.35);
  }

  private stab(owner: Owner, ang: number, strong = false, base = this.stabDmg(owner) + (strong ? STRONG_BONUS : 0), builds = true): void {
    const f = this.fighter(owner);
    this.addFx(owner, strong ? 'strong' : 'stab', f.x, f.y, ang);
    this.avatar(owner)?.play('punch', ang);
    const av = this.sil(owner);
    if (av) av.glint = 1;
    this.sfx(owner, 'stab', f.x, strong ? 0.8 : builds ? 1.15 : 1.5, strong ? 0.8 : builds ? 0.5 : 0.25);
    if (strong) this.sfx(owner, 'slash', f.x, 0.9, 0.6);
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d > STAB_REACH + this.bodyR(t) + this.bodyR(f)) continue;
      const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - f.y, t.x - f.x) - ang));
      if (d > this.bodyR(f) + 6 && off > STAB_HALF) continue;
      this.stabHit(owner, t, base, ang, builds);
      if (strong && this.alive(t)) { this.wound(owner, t); this.spurt(t.x, t.y, ang, 10, true); }
    }
  }

  /** A knife hit: doubled on a hollow-point mark, and it bursts every Muffle slice on them. */
  private stabHit(owner: Owner, t: Fighter, base: number, ang: number, builds = true): void {
    const marked = this.isMarked(t, owner), more = this.boost(t, owner);
    let dmg = base * (marked ? 1 + (MARK_MELEE_MULT - 1) * more : 1);
    if (marked) this.stat(owner, 'markedStabs');
    this.contracts.note(owner, 'knife');
    const n = this.sliceCount(t, owner);
    if (n > 0) {
      dmg += n * SLICE_DMG * more;
      this.stat(owner, 'slicesBurst', n);
      this.slices.delete(t);
      if (t === this.api.npc) this.relay(owner, 'mte-sl:0');
      this.spurt(t.x, t.y, ang, 4 + n, true);
      this.sfx(owner, 'slash', t.x, 0.8, 0.6);
    }
    if (marked && builds) this.sfx(owner, 'crit', t.x, 1.2, 0.4);
    this.hit(owner, t, dmg, undefined, 'knife', true, builds);
    if (this.isBleeding(t)) this.spurt(t.x, t.y, ang, 4);
  }

  private shoot(owner: Owner, ang: number): void {
    const s = this.side(owner);
    if (this.now < s.loadUntil || this.now < s.canUntil) return; // the gun is open, or its end is off: only the knife until it is done
    const hollow = s.rounds > 0;
    if (hollow) s.rounds--;
    this.fire(owner, ang, hollow, false);
    if (this.suppressed(owner)) this.fighter(owner).scaleStampedCooldown(MUTE_ID.technique, CAN_CD);
  }

  private fire(owner: Owner, ang: number, hollow: boolean, barrage: boolean, smg = false): void {
    const f = this.fighter(owner);
    const can = !smg && this.suppressed(owner), out = smg ? 44 : can ? 38 : 22, v = BULLET_SPEED * (can ? CAN_SPEED : 1);
    const mx = f.x + Math.cos(ang) * out;
    const my = f.y + Math.sin(ang) * out;
    // The barrel is longer than the pistol's: somebody inside it is still hit.
    this.side(owner).bullets.push({
      x: f.x + Math.cos(ang) * 22, y: f.y + Math.sin(ang) * 22, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, traveled: 0, hollow, barrage, can, smg,
    });
    if (can) {
      if (this.seesShot(owner)) { this.addFx(owner, 'muzzle', mx, my, ang, 0, hollow); this.sfx(owner, 'hush', f.x, 1.8, 0.35); }
      return;
    }
    this.addFx(owner, 'muzzle', mx, my, ang, 0, hollow);
    this.sfx(owner, 'musket', f.x, hollow ? 1.3 : barrage ? 2 : smg ? 2.3 : 1.7, barrage ? 0.18 : smg ? 0.14 : 0.3);
  }

  /** A suppressed shot is only seen by the side that fired it. */
  private seesShot(owner: Owner): boolean { return owner === 'player' || this.api.isInvasion; }

  /** Suppressor (right click): on or off, a second either way. */
  toggleCan(owner: Owner): boolean {
    const s = this.side(owner);
    if (!this.up(owner, 'click') || this.now < s.canUntil || s.exec || s.barrage || s.quiet) return false;
    s.can = !s.can;
    s.canUntil = this.now + CAN_MS;
    this.sfx(owner, 'reload', this.fighter(owner).x, 1.8, 0.4);
    this.relay(owner, `mte-su:${s.can ? 1 : 0}`);
    return true;
  }

  /** E: open the gun and load five hollow points (1.5s). */
  doHollow(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (this.up(owner, 'e')) {
      const close = !!this.nearest(owner, f.x, f.y, this.meleeR(owner) + 20);
      // The other machine's idea of how close they are may differ: it is told which it was.
      this.relay(owner, close ? `mte-bs:${STRIKES}` : 'mte-bh');
      if (close) { this.takeStance(owner); return; }
    }
    s.rounds = 0;
    s.loadStart = this.now;
    s.loadUntil = this.now + (this.focused(owner, 'silencer') ? SILENCER_LOAD_MS : LOAD_MS);
    this.avatar(owner)?.play('clap');
    this.sfx(owner, 'reload', f.x, 0.9, 0.55);
  }

  /** Blade Stance: three strong strikes in hand, at once. What is in the gun stays there. */
  private takeStance(owner: Owner): void {
    const f = this.fighter(owner);
    this.side(owner).strikes = STRIKES;
    this.avatar(owner)?.play('flex');
    const av = this.sil(owner);
    if (av) av.glint = 1;
    this.sfx(owner, 'slash', f.x, 1.6, 0.5);
  }

  /** R: the knife into the floor — a black-and-white circle that silences whoever is inside. */
  doSanctuary(owner: Owner): void {
    const f = this.fighter(owner);
    this.side(owner).sanct = { x: f.x, y: f.y + 8, born: this.now, seed: Math.random() * 10 };
    this.side(owner).restocked = false;
    this.avatar(owner)?.play('slam', Math.PI / 2);
    this.sfx(owner, 'stab', f.x, 0.6, 0.7);
    this.sfx(owner, 'hush', f.x, 0.8, 0.6);
    this.api.scene.cameras.main.shake(80, 0.002);
  }

  /** Whether F has anything to detonate. */
  canFocus(owner: Owner): boolean {
    const f = this.fighter(owner);
    return this.targetsOf(owner).some((t) => Math.hypot(t.x - f.x, t.y - f.y) <= DET_RANGE && this.markCount(owner, t) > 0);
  }

  /** F: detonate every mark on every enemy in range — the more of the three, the harder. */
  doFocus(owner: Owner): void {
    const f = this.fighter(owner);
    this.avatar(owner)?.play('flex');
    this.sfx(owner, 'status-silence', f.x, 0.8, 0.5);
    if (!this.simulates(owner)) return;
    const s = this.side(owner);
    const blows: { t: Fighter; n: number; dmg: number }[] = [];
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - f.x, t.y - f.y) > DET_RANGE) continue;
      const n = this.markCount(owner, t);
      if (!n) continue;
      const stacks = this.focusStacks(owner, t);
      const dmg = (DET_DMG[n] + stacks * DET_FOCUS_PER) * (1 + FOCUS_PER * this.boost(t, owner) * stacks);
      blows.push({ t, n, dmg });
    }
    for (const b of blows) {
      this.hit(owner, b.t, b.dmg, b.n >= 3 ? { pierce: true } : undefined, 'detonation', false);
      this.stat(owner, 'detonated', b.n);
      if (b.n >= 3) this.contracts.note(owner, 'det3');
      this.marks.delete(b.t);
      this.wounds.delete(b.t);
      this.panics.delete(b.t);
      this.relics.shatter(b.t, b.n, this.now);
      if (s.focus?.t === b.t) s.focus = null;
      this.addFx(owner, 'det', b.t.x, b.t.y, 0, b.n);
      this.sfx(owner, b.n >= 3 ? 'explosion-medium' : 'crit', b.t.x, b.n >= 3 ? 1.3 : 0.9, 0.5 + b.n * 0.1);
      if (b.n >= 3) this.api.scene.cameras.main.shake(120, 0.004);
      if (b.t === this.api.npc) this.relay(owner, `mte-dt:${b.n}`);
      if (this.up(owner, 'f') && this.alive(b.t)) {
        this.panics.set(b.t, { by: owner, n: b.n, until: this.now + PANIC_BASE_MS + PANIC_PER_MS * b.n });
        this.contracts.note(owner, 'panic');
        this.sfx(owner, 'heartbeat', b.t.x, 1.6, 0.5);
        if (b.t === this.api.npc) this.relay(owner, `mte-pa:${b.n}`);
      }
    }
  }

  /** Q: far, a barrage that slices; close, a dash into the execution. */
  doMuffle(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const near = this.nearest(owner, f.x, f.y, CLOSE_R);
    if (near) {
      const ang = Math.atan2(ty - f.y, tx - f.x);
      const to = this.clampToArena(f.x + Math.cos(ang) * DASH_PX, f.y + Math.sin(ang) * DASH_PX);
      s.dash = { fx: f.x, fy: f.y, tx: to.x, ty: to.y, born: this.now };
      this.avatar(owner)?.play('dash', ang);
      this.sfx(owner, 'dash', f.x, 0.9, 0.6);
    } else {
      s.barrage = { start: this.now, fired: 0 };
      this.sfx(owner, 'reload', f.x, 1.6, 0.4);
    }
  }

  // ── Execution ──────────────────────────────────────────────────────────────

  private botPress(owner: Owner, ringAt: number): number {
    if (owner !== 'npc') return 0;
    const chance = [0.45, 0.6, 0.75, 0.88, 0.95][Phaser.Math.Clamp(this.api.npcLevel, 0, 4)];
    return Math.random() < chance ? ringAt - 50 + Math.random() * 100 : 0;
  }

  private startExec(owner: Owner, victim: Fighter): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.dash = null;
    const ang = Math.atan2(victim.y - f.y, victim.x - f.x);
    this.place(f, victim.x - Math.cos(ang) * (this.bodyR(victim) + 16), victim.y - Math.sin(ang) * (this.bodyR(victim) + 16));
    const ringFrom = this.now + RING_FIRST_DELAY_MS;
    s.exec = {
      victim, start: this.now, ringFrom, ringAt: ringFrom + RING_MS, results: [],
      botPressAt: this.botPress(owner, ringFrom + RING_MS), remote: false,
    };
    this.greyFrom = this.now;
    this.sfx(owner, 'heartbeat', victim.x, 0.8, 0.8);
    this.sfx(owner, 'hush', victim.x, 0.6, 0.6);
    if (victim === this.api.npc) this.relay(owner, 'mte-ex');
  }

  /** The caster answered the ring (a click or Q). */
  private answer(owner: Owner): void {
    const e = this.side(owner).exec;
    if (!e || e.remote || this.now < e.ringFrom) return;
    const off = this.now - e.ringAt;
    this.resolveRing(owner, off >= -RING_EARLY_MS && off <= RING_LATE_MS);
  }

  private resolveRing(owner: Owner, ok: boolean): void {
    const s = this.side(owner);
    const e = s.exec;
    if (!e) return;
    e.results.push(ok);
    const f = this.fighter(owner);
    const ang = Math.atan2(e.victim.y - f.y, e.victim.x - f.x);
    if (ok) {
      this.addFx(owner, 'stab', f.x, f.y, ang);
      this.avatar(owner)?.play('punch', ang);
      const av = this.sil(owner);
      if (av) av.glint = 1;
      this.sfx(owner, 'stab', e.victim.x, 0.9 + e.results.length * 0.06, 0.8);
      this.sfx(owner, 'status-bleed', e.victim.x, 1, 0.5);
      this.spurt(e.victim.x, e.victim.y, ang, 16, true);
      this.stabHit(owner, e.victim, EXEC_STAB_DMG, ang);
      this.stat(owner, 'execStabs');
    } else {
      this.addFx(owner, 'miss', e.victim.x, e.victim.y, ang);
      this.sfx(owner, 'whoosh', e.victim.x, 1.4, 0.4);
    }
    if (e.victim === this.api.npc) this.relay(owner, `mte-st:${ok ? 1 : 0}`);
    if (e.results.length >= EXEC_RINGS) { this.endExec(owner, true); return; }
    e.ringFrom = this.now + RING_DELAY_MS;
    e.ringAt = e.ringFrom + RING_MS;
    e.botPressAt = this.botPress(owner, e.ringAt);
  }

  private endExec(owner: Owner, bleed: boolean): void {
    const s = this.side(owner);
    const e = s.exec;
    if (!e) return;
    s.exec = null;
    this.greyEndAt = this.now;
    if (bleed && this.alive(e.victim)) {
      this.bleeds.set(e.victim, { by: owner, until: this.now + BLEED_MS, dropAt: this.now });
      this.sfx(owner, 'status-bleed', e.victim.x, 0.7, 0.6);
    }
    if (e.victim === this.api.npc && !e.remote) this.relay(owner, `mte-exx:${bleed ? 1 : 0}`);
  }

  // ── Hush ───────────────────────────────────────────────────────────────────

  /** C: three seconds to go quiet, three to come back. Pressed again on the way, it is called off. */
  doHush(owner: Owner): boolean {
    const s = this.side(owner), f = this.fighter(owner);
    if (!this.hasHush(owner) || s.exec || s.barrage || s.dash || s.step || (!s.quiet && s.loadUntil > this.now)) return false;
    // Silenced (by anyone, Restock included), it will not start. It can always be put away.
    if (!s.quiet && !this.canCast(f)) return false;
    const q = s.quiet;
    if (!q) s.quiet = { phase: 'in', since: this.now, clip: SMG_CLIP, loadFrom: 0, nextShot: 0, nextStab: 0, knifeAt: -Infinity, hits: 0 };
    else if (q.phase === 'in') s.quiet = null;
    else { q.phase = q.phase === 'on' ? 'out' : 'on'; q.since = this.now; }
    this.sfx(owner, 'hush', f.x, s.quiet ? 0.6 : 1.3, 0.6);
    this.relayQuiet(owner);
    return true;
  }
  private relayQuiet(owner: Owner): void { const q = this.side(owner).quiet; this.relay(owner, `mte-qs:${q ? { in: 1, on: 2, out: 3 }[q.phase] : 0}`); }

  /** The trigger is down this frame. */
  private pull(owner: Owner): void { this.side(owner).trigger = this.now; }

  private tickQuiet(owner: Owner): void {
    const s = this.side(owner), q = s.quiet;
    if (!q) return;
    const f = this.fighter(owner), sim = this.simulates(owner);
    if (owner === 'npc' && this.now < this.botTriggerUntil) this.pull('npc');
    if (q.phase !== 'on') {
      // The other machine waits to be told.
      if (!sim || this.now - q.since < HUSH_MS) return;
      if (q.phase === 'out') s.quiet = null;
      else { q.phase = 'on'; q.since = this.now; this.sfx(owner, 'reload', f.x, 0.7, 0.7); }
      this.relayQuiet(owner);
      return;
    }
    if (q.loadFrom && this.now - q.loadFrom >= SMG_RELOAD_MS) { q.loadFrom = 0; q.clip = SMG_CLIP; this.sfx(owner, 'reload', f.x, 1.2, 0.6); }
    if (this.now - s.trigger > (sim ? 50 : 260) || Date.now() < Math.max(f.disarmedUntil, f.chickenUntil)) return;
    const near = this.nearest(owner, f.x, f.y, this.meleeR(owner));
    if (near) {
      if (this.now < q.nextStab) return;
      q.nextStab = this.now + FLURRY_GAP_MS;
      const ang = Math.atan2(near.y - f.y, near.x - f.x);
      this.stab(owner, ang + (Math.random() - 0.5) * 0.7, false, FLURRY_DMG, q.hits++ % SMG_NTH === 0);
      return;
    }
    if (q.loadFrom || this.now < q.nextShot) return;
    // Never more than one catch-up shot, however long the frame was.
    q.nextShot = Math.max(q.nextShot, this.now - SMG_GAP_MS) + SMG_GAP_MS;
    this.fire(owner, this.aimOf(owner) + (Math.random() - 0.5) * 2 * SMG_SPREAD, false, false, true);
    if (--q.clip <= 0) { q.clip = 0; q.loadFrom = this.now; this.sfx(owner, 'reload', f.x, 0.8, 0.6); }
  }

  /** Right click while quiet: the long knife. */
  throwKnife(owner: Owner, ang: number): boolean {
    const s = this.side(owner), q = s.quiet, f = this.fighter(owner);
    if (!q || q.phase !== 'on' || this.now - q.knifeAt < KNIFE_CD_MS || Date.now() < Math.max(f.disarmedUntil, f.chickenUntil)) return false;
    q.knifeAt = this.now;
    this.launchKnife(owner, ang);
    this.relay(owner, `mte-qk:${ang.toFixed(3)}`);
    return true;
  }
  private launchKnife(owner: Owner, ang: number): void {
    const f = this.fighter(owner);
    this.side(owner).knives.push({ x: f.x + Math.cos(ang) * 20, y: f.y + Math.sin(ang) * 20, vx: Math.cos(ang) * KNIFE_SPEED, vy: Math.sin(ang) * KNIFE_SPEED, traveled: 0 });
    this.avatar(owner)?.play('punch', ang);
    this.sfx(owner, 'whoosh', f.x, 1.3, 0.6);
  }

  private tickKnives(owner: Owner, dt: number): void {
    const s = this.side(owner), b = this.api.bounds;
    s.knives = s.knives.filter((k) => {
      k.x += k.vx * dt; k.y += k.vy * dt; k.traveled += KNIFE_SPEED * dt;
      const t = this.targetsOf(owner).find((q) => Math.hypot(q.x - k.x, q.y - k.y) <= this.bodyR(q) + 9);
      if (!t) return k.traveled < KNIFE_RANGE && k.x > b.left && k.x < b.right && k.y > b.top && k.y < b.bottom;
      const ang = Math.atan2(k.vy, k.vx);
      this.spurt(t.x, t.y, ang, 9, true);
      this.sfx(owner, 'stab', t.x, 0.9, 0.7);
      if (this.simulates(owner)) { this.stabHit(owner, t, KNIFE_DMG, ang); if (this.alive(t)) this.wound(owner, t); }
      return false;
    });
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    this.sides = { player: makeSide(), npc: makeSide() };
    this.marks.clear();
    this.slices.clear();
    this.bleeds.clear();
    this.wounds.clear();
    this.panics.clear();
    this.canAgain.clear();
    this.inside = { player: new Set(), npc: new Set() };
    this.relics.reset();
    this.contracts.reset();
    this.oppression.reset();
    this.rmbWas = false;
    this.barMode = '';
    this.botCanAt = 0;
    this.botTriggerUntil = 0;
    this.toldTrigger = -Infinity;
    this.holds.clear();
    this.stains = [];
    this.drops = [];
    this.greyFrom = 0;
    this.greyEndAt = -Infinity;
    this.ptrWas = false;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.bloodGfx, this.dropGfx, this.airGfx, this.ringGfx]) g?.destroy();
    this.groundGfx = this.bloodGfx = this.dropGfx = this.airGfx = this.ringGfx = null;
    this.lens?.destroy();
    this.lens = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.1);
    if (!this.bloodGfx) this.bloodGfx = scene.add.graphics().setDepth(3.25);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
    if (!this.dropGfx) this.dropGfx = scene.add.graphics().setDepth(6.4);
    if (!this.ringGfx) this.ringGfx = scene.add.graphics().setDepth(15);
    if (!this.lens) this.lens = new SilenceLens(scene);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new SilenceAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isMute('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isMute('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isMute('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isMute('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private busy(owner: Owner): boolean {
    const s = this.side(owner);
    return !!(s.bullets.length || s.sanct || s.focus || s.barrage || s.dash || s.exec || s.fx.length || s.streaks.length || s.knives.length || s.step);
  }

  private idle(): boolean {
    if (this.isMute('player') || this.isMute('npc')) return false;
    if (this.relics.busy || this.wounds.size || this.panics.size || this.marks.size || this.slices.size || this.bleeds.size || this.stains.length || this.drops.length) return false;
    if (this.playerAvatar || this.npcAvatar || this.greyAmount() > 0) return false;
    return !BOTH.some((o) => this.busy(o));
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

    for (const owner of BOTH) {
      if (!(this.isMute(owner) && this.alive(this.fighter(owner)))) this.dropSide(owner);
      this.tickLoad(owner);
      this.tickBullets(owner, dt);
      this.tickSanctuary(owner);
      this.tickFocus(owner);
      this.tickBarrage(owner);
      this.tickDash(owner);
      this.tickStep(owner);
      this.tickExec(owner);
      this.tickQuiet(owner);
      this.tickKnives(owner, dt);
      if (this.simulates(owner) && this.up(owner, 'q') && this.alive(this.fighter(owner))) this.contracts.tick(owner);
      this.tickOppression(owner, delta);
      this.tickEffects(owner);
    }
    this.tickStatuses();
    this.tickBlood(dt);
    this.draw();
    this.updateAvatars(delta);
    this.relabelBars();
    this.showStatus();
  }

  private tickOppression(owner: Owner, delta: number): void {
    const on = this.mastered(owner) && this.alive(this.fighter(owner));
    const foe = owner === 'player' ? this.api.npc : this.api.player;
    this.oppression.tick(owner, on && !this.api.isInvasion && this.alive(foe) ? foe : null, delta);
    if (owner === 'player') this.oppression.tickPlain(on ? this.targetsOf('player').filter((f) => f !== this.api.npc || this.api.isInvasion) : [], delta);
  }

  /** The Silence on this side is gone: the knife comes out of the floor, the gun goes quiet. */
  private dropSide(owner: Owner): void {
    const s = this.side(owner);
    s.sanct = null;
    s.barrage = null;
    s.dash = null;
    s.rounds = 0;
    s.loadUntil = 0;
    s.strikes = 0;
    s.can = false;
    s.canUntil = 0;
    s.step = null;
    s.quiet = null;
    if (s.exec && !s.exec.remote) this.endExec(owner, false);
    s.focus = null;
    this.contracts.drop(owner);
  }

  private tickLoad(owner: Owner): void {
    const s = this.side(owner);
    if (s.loadUntil && this.now >= s.loadUntil) {
      s.loadUntil = 0;
      s.rounds = this.roundsMax(owner);
      this.sfx(owner, 'reload', this.fighter(owner).x, 1.4, 0.5);
    }
  }

  private tickBullets(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const b = this.api.bounds;
    for (let i = s.bullets.length - 1; i >= 0; i--) {
      const p = s.bullets[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.traveled += Math.hypot(p.vx, p.vy) * dt;
      let done = p.traveled >= BULLET_RANGE || p.x < b.left || p.x > b.right || p.y < b.top || p.y > b.bottom;
      if (!done) {
        for (const t of this.targetsOf(owner)) {
          // Nearest point of this frame's flight, so a fast round cannot step over somebody.
          const back = Phaser.Math.Clamp(((p.x - t.x) * p.vx + (p.y - t.y) * p.vy) / (p.vx * p.vx + p.vy * p.vy), 0, dt);
          if (Math.hypot(t.x - p.x + p.vx * back, t.y - p.y + p.vy * back) > this.bodyR(t) + 4) continue;
          done = true;
          this.bulletHit(owner, t, p);
          break;
        }
      }
      if (done) s.bullets.splice(i, 1);
    }
  }

  private bulletHit(owner: Owner, t: Fighter, p: Bullet): void {
    const ang = Math.atan2(p.vy, p.vx);
    // Bleeding heavily: every bullet throws blood (both machines draw it; the owner deals the extra).
    const bleeding = this.isBleeding(t);
    if (bleeding) {
      this.spurt(t.x, t.y, ang, 7, true);
      this.sfx(owner, 'status-bleed', t.x, 1.3, 0.35);
    }
    if (!this.simulates(owner)) return;
    const q = p.smg ? this.side(owner).quiet : null, whole = !p.smg || (q ? q.hits++ % SMG_NTH === 0 : false), more = this.boost(t, owner);
    let dmg = p.smg ? SMG_DMG : p.hollow ? HOLLOW_DMG : p.barrage ? BARRAGE_DMG : this.focused(owner, 'backalley') ? ALLEY_BULLET_DMG : BULLET_DMG;
    if (p.can) dmg *= CAN_DMG;
    if (this.isBleeding(t, owner)) dmg += Math.min(BLEED_CAP, t.maxHp * BLEED_PCT) * more * (p.smg ? SMG_BLEED : 1);
    if (this.isWounded(t, owner)) dmg *= 1 + WOUND_MULT * more;
    this.hit(owner, t, dmg, p.hollow ? { trueDamage: true } : undefined, 'bullet', true, whole);
    if (p.hollow) this.contracts.note(owner, 'hollow');
    if (p.traveled > FAR_PX && whole) this.contracts.note(owner, 'far');
    if (p.can && this.now >= (this.canAgain.get(t) ?? 0)) {
      this.canAgain.set(t, this.now + CAN_AGAIN_MS);
      this.silence(owner, t, CAN_SILENCE_MS);
      this.noteSilence(owner);
      this.sfx(owner, 'status-silence', t.x, 1.4, 0.4);
    }
    if (p.hollow) this.mark(owner, t);
    if (p.barrage || (whole && this.focused(owner, 'silencer'))) this.addSlice(owner, t);
  }

  private tickSanctuary(owner: Owner): void {
    const s = this.side(owner);
    const z = s.sanct;
    if (!z) { this.inside[owner].clear(); return; }
    if (this.now - z.born > this.sanctMs(owner)) { s.sanct = null; return; }
    if (this.focused(owner, 'vow')) { const f = this.fighter(owner); z.x = f.x; z.y = f.y + 8; }
    // Silence whoever stands inside, on both machines: the Sanctuary is cast on both, and the caster's has to know too
    // (Deadly Focus counts it, and the relic shows it).
    const now = new Set<Fighter>();
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - z.x, t.y - z.y) > splashOf(this.fighter(owner), SANCT_R) + this.bodyR(t) * 0.5) continue;
      this.silence(owner, t, SILENCE_TICK_MS);
      now.add(t);
      if (this.simulates(owner) && !this.inside[owner].has(t)) this.noteSilence(owner);
    }
    this.inside[owner] = now;
  }

  private tickFocus(owner: Owner): void {
    const s = this.side(owner);
    const f = s.focus;
    if (!f) return;
    if (!this.alive(f.t)) { s.focus = null; if (this.simulates(owner)) this.relayFocus(owner); return; }
    if (!this.simulates(owner)) return;
    // It keeps building while you keep at them.
    if (this.now >= f.tickAt && this.now - f.lastHit < FOCUS_WARM_MS && f.stacks < FOCUS_MAX) {
      f.stacks++;
      f.tickAt = this.now + FOCUS_TICK_MS;
      this.relayFocus(owner);
    } else if (this.now >= f.tickAt) {
      f.tickAt = this.now + FOCUS_TICK_MS;
    }
  }

  private tickBarrage(owner: Owner): void {
    const s = this.side(owner);
    const br = s.barrage;
    if (!br) return;
    const f = this.fighter(owner);
    this.hold(f, 120);
    while (br.fired < BARRAGE_N && this.now >= br.start + br.fired * BARRAGE_GAP_MS) {
      this.fire(owner, this.aimOf(owner) + (Math.random() - 0.5) * 2 * BARRAGE_SPREAD, false, true);
      br.fired++;
    }
    if (br.fired >= BARRAGE_N && this.now >= br.start + BARRAGE_N * BARRAGE_GAP_MS + 120) s.barrage = null;
  }

  private tickDash(owner: Owner): void {
    const s = this.side(owner);
    const d = s.dash;
    if (!d) return;
    const f = this.fighter(owner);
    const k = Math.min(1, (this.now - d.born) / DASH_MS);
    const e = Phaser.Math.Easing.Quadratic.Out(k);
    const px = f.x;
    const py = f.y;
    if (this.owns(f)) {
      this.place(f, d.fx + (d.tx - d.fx) * e, d.fy + (d.ty - d.fy) * e);
      this.hold(f, 60);
    }
    s.streaks.push({ x1: px, y1: py, x2: f.x, y2: f.y, born: this.now });
    if (this.simulates(owner)) {
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - f.x, t.y - f.y) > this.bodyR(t) + this.bodyR(f) + 10) continue;
        this.startExec(owner, t);
        return;
      }
    }
    if (k >= 1) s.dash = null;
  }

  private tickExec(owner: Owner): void {
    const s = this.side(owner);
    const e = s.exec;
    if (!e) return;
    const f = this.fighter(owner);
    if (!this.alive(e.victim) || (!e.remote && !this.alive(f)) || this.now - e.start > EXEC_MAX_MS) {
      this.endExec(owner, false);
      return;
    }
    // Both held where they stand; the victim can't do a thing.
    this.hold(f, 150);
    this.hold(e.victim, 150);
    if (this.owns(e.victim)) e.victim.applyDisarm(150);
    if (e.remote || !this.simulates(owner)) return;
    if (owner === 'npc' && e.botPressAt && this.now >= e.botPressAt) { this.answer(owner); return; }
    if (this.now > e.ringAt + RING_LATE_MS) this.resolveRing(owner, false);
  }

  private tickEffects(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.fx = s.fx.filter((e) => now - e.born < this.fxMs(e.kind));
    s.streaks = s.streaks.filter((l) => now - l.born < 240);
  }

  private fxMs(kind: Fx['kind']): number { return kind === 'det' ? DET_FX_MS : kind === 'strong' || kind === 'restock' ? 380 : FX_MS; }

  private tickStatuses(): void {
    const now = this.now;
    for (const [f, m] of this.marks) if (!this.alive(f) || now >= m.until) this.marks.delete(f);
    for (const map of [this.wounds, this.panics]) for (const [f, m] of map) if (!this.alive(f) || now >= m.until) map.delete(f);
    for (const [f, until] of this.canAgain) if (!this.alive(f) || now >= until) this.canAgain.delete(f);
    for (const [f, s] of this.slices) if (!this.alive(f) || s.n <= 0) this.slices.delete(f);
    for (const [f, until] of this.holds) if (!this.alive(f) || now >= until) this.holds.delete(f);
    for (const [f, b] of this.bleeds) {
      if (!this.alive(f) || now >= b.until) { this.bleeds.delete(f); continue; }
      if (now >= b.dropAt) {
        b.dropAt = now + BLEED_DROP_MS * (0.7 + Math.random() * 0.6);
        this.stain(f.x + (Math.random() - 0.5) * 14, f.y + 14 + Math.random() * 6, 2.5 + Math.random() * 3.5);
      }
    }
  }

  private tickBlood(dt: number): void {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      d.vz -= 900 * dt;
      if (d.z <= 0) {
        this.drops.splice(i, 1);
        this.stain(d.x, d.y, d.r * 1.2);
      }
    }
    const now = this.now;
    this.stains = this.stains.filter((s) => now - s.born < STAIN_LIFE_MS);
  }

  /** How black-and-white the whole screen is (an execution on either side, then the fade back). */
  private greyAmount(): number {
    const now = this.now;
    if (this.sides.player.exec || this.sides.npc.exec) return Math.min(1, (now - this.greyFrom) / GREY_IN_MS);
    return Math.max(0, 1 - (now - this.greyEndAt) / GREY_FADE_MS);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const bg = this.bloodGfx!;
    const dg = this.dropGfx!;
    const ag = this.airGfx!;
    const rg = this.ringGfx!;
    for (const g of [gg, bg, dg, ag, rg]) g.clear();
    const now = this.now;
    const t = this.t;
    const zones: { x: number; y: number; r: number }[] = [];
    const flat = !this.lens?.isGrey;

    // Blood: the stains on the floor, the drops in the air. Red always.
    for (const s of this.stains) {
      const age = now - s.born;
      const a = Math.min(1, age / 120) * Math.min(1, (STAIN_LIFE_MS - age) / 3000);
      drawStain(bg, this.pcol, s.x, s.y, s.r, s.seed, a);
    }
    for (const d of this.drops) drawDrop(dg, this.pcol, d.x, d.y - d.z, d.vx, d.vy - d.vz, d.r, 1);

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      const f = this.fighter(owner);

      if (s.sanct) {
        const age = now - s.sanct.born;
        const sanctR = splashOf(f, SANCT_R);
        const life = Math.min(1, (this.sanctMs(owner) - age) / 500);
        drawSanctuary(gg, col, s.sanct.x, s.sanct.y, sanctR, t, age / 1000, life, s.sanct.seed, flat);
        if (life > 0.15) zones.push({ x: s.sanct.x, y: s.sanct.y, r: sanctR * Math.min(1, age / 250) });
      }

      for (const l of s.streaks) drawDashStreak(ag, col, l.x1, l.y1, l.x2, l.y2, 1 - (now - l.born) / 240);
      for (const b of s.bullets) {
        if (b.can && !this.seesShot(owner)) continue;
        drawBullet(ag, col, b.x, b.y, Math.atan2(b.vy, b.vx), b.hollow, b.barrage || b.smg);
      }
      for (const k of s.knives) drawThrownKnife(ag, col, k.x, k.y, Math.atan2(k.vy, k.vx), t);
      if (s.quiet && s.quiet.phase !== 'on' && f.visible) drawHushCharge(ag, col, f.x, f.y, Math.min(1, (now - s.quiet.since) / HUSH_MS), s.quiet.phase === 'out', t);
      if (owner === 'player' && s.quiet?.phase === 'on') drawClip(ag, col, f.x, f.y, s.quiet.clip, SMG_CLIP, s.quiet.loadFrom ? (now - s.quiet.loadFrom) / SMG_RELOAD_MS : 0);

      for (const e of s.fx) {
        const k = (now - e.born) / this.fxMs(e.kind);
        if (e.kind === 'stab') drawStab(ag, col, e.x, e.y, e.ang, STAB_REACH, k, e.seed);
        else if (e.kind === 'strong') drawStrongStab(ag, col, e.x, e.y, e.ang, k, e.seed);
        else if (e.kind === 'restock') drawRestock(ag, col, e.x, e.y, k, e.seed);
        else if (e.kind === 'muzzle') drawMuzzle(ag, col, e.x, e.y, e.ang, k, e.hollow);
        else if (e.kind === 'det') drawDetonation(ag, col, e.x, e.y, e.n, k, e.seed);
        else {
          // A missed ring: a grey whiff past them.
          ag.lineStyle(2 * (1 - k), col(SIL.grey), 1 - k);
          ag.beginPath();
          ag.arc(e.x, e.y, 30 + k * 10, e.ang + 1.2, e.ang + 2.2);
          ag.strokePath();
        }
      }

      // The aura on whoever this side is focused on.
      if (s.focus && s.focus.stacks > 0 && this.alive(s.focus.t) && s.focus.t.visible) {
        drawFocusAura(ag, col, s.focus.t.x, s.focus.t.y, this.bodyR(s.focus.t), s.focus.stacks / FOCUS_MAX, t, 1);
      }

      // Rounds left: five little white bullets under the gunman.
      if (this.isMute(owner) && this.alive(f) && f.visible && s.rounds > 0 && !s.quiet) {
        for (let i = 0; i < s.rounds; i++) {
          const px = f.x - (s.rounds > ROUNDS ? s.rounds - 1 : ROUNDS - 1) * 3 + i * 6;
          ag.fillStyle(col(SIL.ink), 0.8);
          ag.fillRect(px - 1.8, f.y + 27, 3.6, 7);
          ag.fillStyle(col(SIL.hollow), 1);
          ag.fillRect(px - 1.2, f.y + 27.5, 2.4, 6);
        }
      }

      // Strong strikes, under the rounds if there are any.
      if (this.isMute(owner) && this.alive(f) && f.visible && !s.quiet) {
        for (let i = 0; i < s.strikes; i++) drawStrikePip(ag, col, f.x + (i - (s.strikes - 1) / 2) * 12, f.y + (s.rounds > 0 ? 45 : 35), t, i);
      }

      // The execution: the closing ring only on the caster's own screen, the tally for both.
      const e = s.exec;
      if (e && this.alive(e.victim)) {
        const v = e.victim;
        // Hit or miss, now or not yet: these two keep their own colours under a focus.
        const cue = FOCUS_IDS.some((id) => this.api.hasFocus(owner, id)) ? (c: number): number => c : col;
        if (!e.remote && owner === 'player' && now >= e.ringFrom) {
          const p = Phaser.Math.Clamp((now - e.ringFrom) / RING_MS, 0, 1.2);
          const r = RING_R0 + (RING_MARK_R - RING_R0) * p;
          const off = now - e.ringAt;
          drawExecRing(rg, cue, v.x, v.y, r, RING_MARK_R, off >= -RING_EARLY_MS && off <= RING_LATE_MS, 1);
        }
        drawExecTally(rg, cue, v.x, v.y - this.bodyR(v) - 22, e.results, EXEC_RINGS);
      }
    }

    // Marks and slices on bodies.
    for (const [f, w] of this.wounds) if (f.visible) drawWound(ag, this.col(w.by), f.x, f.y, this.bodyR(f), t, Math.min(1, (w.until - now) / 400));
    for (const [f, p] of this.panics) if (f.visible) drawPanic(ag, this.col(p.by), f.x, f.y, this.bodyR(f), t, p.n / 5);
    for (const [f, s] of this.slices) {
      if (f.visible) drawSlices(ag, this.col(s.by), f.x, f.y, this.bodyR(f), s.n, t, 1);
    }

    this.drawFading(ag);
    this.drawRelics();
    this.contracts.draw(this.up('player', 'q') && this.alive(this.api.player), ag, t, this.api.player);
    this.lens?.update(this.greyAmount(), [bg, dg], zones, [...this.relics.layers, ...this.contracts.layers]);
  }

  /** Oppression, as the one causing it sees it. The one it is done to sees it on their own cards. */
  private drawFading(g: Phaser.GameObjects.Graphics): void {
    if (!this.mastered('player')) return;
    const foe = this.api.npc;
    if (!this.api.isInvasion && this.alive(foe) && foe.visible && !foe.forceInvisible) {
      const lv = this.oppression.levels('player');
      drawOppression(g, foe.x, foe.y + this.bodyR(foe) + 18, [lv.E, lv.R, lv.F, lv.Q], [RELIC_COLORS.E, RELIC_COLORS.R, RELIC_COLORS.F, RELIC_COLORS.Q], this.t);
    }
    for (const f of this.targetsOf('player')) {
      if (f === foe && !this.api.isInvasion) continue;
      const lv = this.oppression.plainLevel(f);
      if (lv > 0 && f.visible) drawOppression(g, f.x, f.y + this.bodyR(f) + 12, [lv], [RELIC_COLORS.R], this.t);
    }
  }

  /** What `by` has on `t`, as the relic tells it. */
  effectsOn(t: Fighter, by: Owner): RelicEffect[] {
    const out: RelicEffect[] = [], now = this.now, m = this.boost(t, by), pct = (n: number): string => `${Math.round(n * 100)}%`;
    const stacks = this.focusStacks(by, t), mute = t.silencedUntil - Date.now(), p = this.panicOf(t, by), n = this.sliceCount(t, by), b = this.bleeds.get(t);
    if (stacks > 0) out.push({ gem: 'focus', name: `Deadly Focus x${stacks}`, text: `Takes ${pct(FOCUS_PER * m * stacks)} more damage from Silence.`, fill: 0.3 + 0.7 * stacks / FOCUS_MAX });
    if (this.isMarked(t, by)) out.push({ gem: 'hollow', name: 'Hollow Point', text: `Knife hits deal ${pct((MARK_MELEE_MULT - 1) * m)} more damage.`, leftMs: this.marks.get(t)!.until - now });
    if (mute > 0) out.push({ gem: 'silence', name: 'Silenced', text: 'Can only use the click ability.', leftMs: mute });
    if (this.isWounded(t, by)) out.push({ gem: 'wound', name: 'Wounded', text: `Bullets deal ${pct(WOUND_MULT * m)} more damage.`, leftMs: this.wounds.get(t)!.until - now });
    if (p) out.push({ gem: 'panic', name: 'Panicked', text: `Every other effect here is ${pct(PANIC_PER * p.n)} stronger.`, leftMs: p.until - now });
    if (n > 0) out.push({ gem: 'slices', name: `Slices x${n}`, text: `The next knife hit bursts them for ${Math.round(n * SLICE_DMG * m)}.` });
    if (b && b.by === by && now < b.until) out.push({ gem: 'bleed', name: 'Bleeding', text: `Bullets deal ${Math.round(Math.min(BLEED_CAP, t.maxHp * BLEED_PCT) * m)} more damage each.`, leftMs: b.until - now });
    return out;
  }

  private drawRelics(): void {
    const on: Parameters<SilenceRelics['update']>[2] = [];
    for (const by of BOTH) {
      if (!this.isMute(by) && !this.side(by).sanct) continue;
      for (const f of this.targetsOf(by)) {
        if (!f.visible || f.forceInvisible || on.some((o) => o.f === f)) continue;
        const effects = this.effectsOn(f, by);
        // Over the name of the execution's tally, while there is one.
        if (effects.length) on.push({ f, by, y: f.y - this.bodyR(f) - (this.side(by).exec?.victim === f ? 64 : 46), effects });
      }
    }
    const p = this.api.pointer;
    this.relics.update(this.now, this.t, on, { x: p.worldX, y: p.worldY });
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      const ang = s.exec && !s.exec.remote ? Math.atan2(s.exec.victim.y - f.y, s.exec.victim.x - f.x) : this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(this.mastered(owner));
      av.setHold(s.barrage ? 'gun' : null, ang);
      if (av instanceof SilenceAvatar) {
        av.hollow = s.rounds > 0;
        const fit = Phaser.Math.Clamp(1 - (s.canUntil - this.now) / CAN_MS, 0, 1);
        av.can = this.up(owner, 'click') ? (s.can ? fit : s.canUntil > this.now ? 1 - fit : 0) : 0;
        av.quiet = s.quiet?.phase === 'on' ? 1 : 0;
        av.mag = (s.quiet?.clip ?? 0) / SMG_CLIP;
        av.magLoad = s.quiet?.loadFrom ? Phaser.Math.Clamp((this.now - s.quiet.loadFrom) / SMG_RELOAD_MS, 0.01, 1) : 0;
        av.loading = s.loadUntil ? Phaser.Math.Clamp((this.now - s.loadStart) / LOAD_MS, 0.01, 1) : 0;
      }
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isMute('player')) { this.ptrWas = false; return; }
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey, masteryKey } = this.api;
    const s = this.sides.player;
    const denied = (): void => { Sfx.play('ui-denied', { volume: 0.3 }); };
    const rmb = pointer.rightButtonDown(), rmbClicked = rmb && !this.rmbWas;
    this.rmbWas = rmb;

    const down = pointer.leftButtonDown();
    const clicked = down && !this.ptrWas;
    this.ptrWas = down;

    // Mid-execution the click (or Q) answers the ring, and nothing else is pressed.
    if (s.exec) {
      if (clicked || just(qKey)) this.answer('player');
      return;
    }
    if (s.barrage || s.dash || s.step) return;
    if (this.hasHush('player') && just(masteryKey) && !this.doHush('player')) denied();
    // Going quiet, being quiet and coming back: no abilities. The keys are read so none fires late.
    if (s.quiet) {
      if ([eKey, rKey, fKey, qKey].filter(just).length) denied();
      if (s.quiet.phase !== 'on') return;
      if (down) { if (this.now - s.trigger > 150) this.toldTrigger = -Infinity; this.pull('player'); this.tellTrigger(); }
      if (rmbClicked && !this.throwKnife('player', Math.atan2(mouseY - p.y, mouseX - p.x))) denied();
      return;
    }
    if (rmbClicked && this.up('player', 'click')) this.toggleCan('player');

    // Holding the button keeps attacking as the cooldown allows.
    if (down) p.castAbility(MUTE_ID.technique, ctx());
    if (just(eKey) && !s.loadUntil) p.castAbility(MUTE_ID.hollow, ctx());
    // R goes back to a circle that is still up, and lays a new one when there is none to go back to.
    if (just(rKey) && !this.doRestock('player', mouseX, mouseY)) p.castAbility(MUTE_ID.sanctuary, ctx());
    if (just(fKey) && this.canFocus('player')) p.castAbility(MUTE_ID.focus, ctx());
    if (just(qKey)) p.castAbility(MUTE_ID.muffle, ctx());
  }

  private toldTrigger = -Infinity;
  /** Online: the trigger is still down. The other machine fires for as long as it keeps hearing so. */
  private tellTrigger(): void {
    if (this.now - this.toldTrigger < 150) return;
    this.toldTrigger = this.now;
    this.relay('player', 'mte-qf');
  }

  private speedOf(owner: Owner): number {
    const f = this.fighter(owner) as Fighter | null;
    // A replica already walks at its owner's speed.
    if (!f || f.netGhost || !this.isMute(owner)) return 1;
    const q = this.side(owner).quiet;
    return (q ? (q.phase === 'on' ? HUSH_SPEED : HUSH_CHARGE_SPEED) : 1) * this.contracts.speedMult(owner);
  }
  getPlayerSpeedMult(): number { return this.speedOf('player'); }
  getNpcSpeedMult(): number { return this.speedOf('npc'); }

  /** Interrupted on the way in, it does not happen; on the way out, the quiet weapons stay up. */
  cancelCharges(f: Fighter): string[] {
    const owner = BOTH.find((o) => this.fighter(o) === f), s = owner && this.side(owner), q = s?.quiet;
    if (!owner || !s || !q || q.phase === 'on') return [];
    if (q.phase === 'in') s.quiet = null; else q.phase = 'on';
    this.relayQuiet(owner);
    return ['Hush'];
  }

  revertForms(f: Fighter): string[] {
    const owner = BOTH.find((o) => this.fighter(o) === f);
    if (!owner || !this.quietOn(owner)) return [];
    this.side(owner).quiet = null;
    this.relayQuiet(owner);
    return ['Quiet mode'];
  }

  /** The cards name what their key would do now. */
  private relabelBars(): void {
    if (!this.isMute('player')) return;
    const s = this.side('player'), p = this.api.player;
    const click = s.quiet ? 'Submachine Gun' : s.strikes > 0 ? 'Strong Strike' : s.can && this.up('player', 'click') ? 'Suppressed' : null;
    const again = this.canRestock('player');
    const mode = `${click}|${again}|${s.quiet?.phase}`;
    if (mode === this.barMode) return;
    this.barMode = mode;
    for (const bar of this.api.abilityBars) {
      const def = p.element.abilities.find((a) => a.id === bar.abilityId);
      const name = def?.id === MUTE_ID.technique ? click ?? def.name : def?.id === MUTE_ID.sanctuary ? (again ? 'Restock' : def.name) : null;
      if (def && name) bar.lbl?.setText(`${def.displayKey}  ${name}`);
    }
  }

  private showStatus(): void {
    const me = this.api.player, mine = this.isMute('player'), s = this.sides.player, now = this.now;
    const set = (id: string, on: boolean, name: string, emoji: string, color: number, description: string, until?: number, count?: number): void =>
      this.api.setStatusIndicator(id, on ? { name, emoji, color, description, until, count } : null);
    set('mute-quiet', mine && !!s.quiet, 'Quiet', '🤫', SIL.red, 'Slower, and only your quiet weapons work: submachine gun, flurry up close, right click for the knife.');
    const paid = mine ? this.contracts.live('player') : [], last = paid[paid.length - 1];
    set('mute-bounty', !!last, 'Bounty', '📜', 0xf4cc58, paid.map((b) => b.text).join(', '), last?.until, paid.length > 1 ? paid.length : undefined);
    const w = this.wounds.get(me), p = this.panicOf(me, 'npc');
    set('mute-wound', !!w && w.by === 'npc' && now < w.until, 'Wounded', '🩸', SIL.red, `Bullets hurt you ${Math.round(WOUND_MULT * this.boost(me, 'npc') * 100)}% more.`, w?.until);
    set('mute-panic', !!p, 'Panicked', '😱', 0xb450ff, `Everything Silence has put on you is ${Math.round(PANIC_PER * (p?.n ?? 0) * 100)}% stronger.`, p?.until);
    const lv = this.mastered('npc') && !this.api.isInvasion ? this.oppression.levels('npc') : null;
    set('mute-oppression', !!lv && Math.max(lv.E, lv.R, lv.F, lv.Q) > 0, 'Oppression', '🩶', SIL.grey, 'Abilities you leave ready lose their colour. The next use of a white one does up to 40% less damage and takes up to 60% longer to come back.');
  }

  isPlayerControlLost(): boolean {
    const me = this.api.player;
    const until = me ? this.holds.get(me) : undefined;
    return until !== undefined && this.now < until;
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    const s = this.sides.npc;
    return !!(s.barrage || s.dash || s.exec || s.step) || this.sides.player.exec?.victim === n;
  }

  /** Loaded hollow points sit on the click, which fires them. */
  getCharges(abilityId: string): AbilityCharges | null {
    const s = this.sides.player;
    if (abilityId !== MUTE_ID.technique || !this.isMute('player')) return null;
    if (s.quiet) return { have: s.quiet.clip, max: SMG_CLIP, reload: s.quiet.loadFrom ? Phaser.Math.Clamp((this.now - s.quiet.loadFrom) / SMG_RELOAD_MS, 0, 1) : undefined };
    if (s.strikes > 0) return { have: s.strikes, max: STRIKES };
    return s.rounds > 0 ? { have: s.rounds, max: this.roundsMax('player') } : null;
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (!this.isMute('player')) return null;
    if (abilityId === HUSH_ID) return s.quiet && s.quiet.phase !== 'on' ? Phaser.Math.Clamp((this.now - s.quiet.since) / HUSH_MS, 0, 1) : 1;
    if (s.quiet && (Object.values(MUTE_ID) as string[]).includes(abilityId)) return abilityId === MUTE_ID.technique ? null : 0;
    if (abilityId === MUTE_ID.sanctuary && this.canRestock('player')) return 1;
    if (abilityId === MUTE_ID.hollow && s.loadUntil) return Phaser.Math.Clamp((time - s.loadStart) / (s.loadUntil - s.loadStart), 0, 1);
    return null;
  }

  /** Online pseudo-casts: anything `mte-`. They all describe what the npc's Silence did to us. */
  replayNet(id: string): boolean {
    if (!id.startsWith('mte-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const me = this.api.player;
    // Said by whoever Oppression is being done to, to the one doing it.
    if (parts[0] === 'mte-op') { this.oppression.hear('player', [n(1), n(2), n(3), n(4)]); return true; }
    if (!this.alive(me)) return true;
    const s = this.sides.npc;
    switch (parts[0]) {
      case 'mte-mk':
        this.marks.set(me, { by: 'npc', until: this.now + MARK_MS });
        break;
      case 'mte-sl':
        if (n(1) > 0) this.slices.set(me, { by: 'npc', n: n(1) });
        else this.slices.delete(me);
        break;
      case 'mte-fc':
        s.focus = n(1) > 0 ? { t: me, stacks: n(1), lastHit: this.now, tickAt: Infinity } : null;
        break;
      case 'mte-wd':
        this.wounds.set(me, { by: 'npc', until: this.now + WOUND_MS });
        this.sfx('npc', 'status-bleed', me.x, 1.2, 0.45);
        break;
      case 'mte-pa':
        this.panics.set(me, { by: 'npc', n: n(1), until: this.now + PANIC_BASE_MS + PANIC_PER_MS * n(1) });
        this.sfx('npc', 'heartbeat', me.x, 1.6, 0.5);
        break;
      case 'mte-su':
        s.can = n(1) === 1;
        s.canUntil = this.now + CAN_MS;
        break;
      case 'mte-bs':
        // E was the knife's, or a strike was used.
        s.strikes = n(1);
        if (n(1) === STRIKES) s.loadUntil = 0;
        break;
      case 'mte-bh':
        // E was the gun's.
        if (!s.loadUntil) { s.rounds = 0; s.loadStart = this.now; s.loadUntil = this.now + LOAD_MS; }
        break;
      case 'mte-rs':
        this.restockNow('npc', this.api.width - n(1), n(2));
        break;
      case 'mte-qs': {
        const phase = ([null, 'in', 'on', 'out'] as const)[n(1)] ?? null;
        s.quiet = phase ? { ...(s.quiet ?? { clip: SMG_CLIP, loadFrom: 0, nextShot: 0, nextStab: 0, knifeAt: -Infinity, hits: 0 }), phase, since: this.now } : null;
        this.sfx('npc', 'hush', this.api.npc.x, phase === 'out' || !phase ? 1.3 : 0.6, 0.5);
        break;
      }
      case 'mte-qf':
        this.pull('npc');
        break;
      case 'mte-qk':
        this.launchKnife('npc', Math.PI - n(1));
        break;
      case 'mte-dt':
        this.relics.shatter(me, n(1), this.now);
        this.wounds.delete(me);
        this.panics.delete(me);
        this.marks.delete(me);
        s.focus = null;
        this.addFx('npc', 'det', me.x, me.y, 0, n(1));
        this.sfx('npc', n(1) >= 3 ? 'explosion-medium' : 'crit', me.x, 1, 0.6);
        break;
      case 'mte-ex':
        s.dash = null;
        s.exec = { victim: me, start: this.now, ringFrom: Infinity, ringAt: Infinity, results: [], botPressAt: 0, remote: true };
        this.greyFrom = this.now;
        this.sfx('npc', 'heartbeat', me.x, 0.8, 0.8);
        break;
      case 'mte-st': {
        const ok = n(1) === 1;
        s.exec?.results.push(ok);
        const f = this.api.npc;
        const ang = Math.atan2(me.y - f.y, me.x - f.x);
        if (ok) {
          this.spurt(me.x, me.y, ang, 16, true);
          this.addFx('npc', 'stab', f.x, f.y, ang);
          this.sfx('npc', 'stab', me.x, 1, 0.8);
        } else {
          this.addFx('npc', 'miss', me.x, me.y, ang);
        }
        break;
      }
      case 'mte-exx':
        if (s.exec) {
          s.exec = null;
          this.greyEndAt = this.now;
        }
        if (n(1) === 1) this.bleeds.set(me, { by: 'npc', until: this.now + BLEED_MS, dropAt: this.now });
        break;
      default:
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Hollow Point → mark → knife: with a red plus on them, close in and stab (×2).
  //   Muffle barrage → slices → knife: with slices on them, close in and stab to burst them.
  //   Sanctuary → silence → Deadly Focus: drop the circle on top of them, then detonate.
  //   Marks → F: detonate with two or three marks up (or one and a deep aura).
  //   Execution → bleeding → bullets: while they bleed, keep range and shoot.

  //   Suppressor → silence → the rest: fitted for a fight at range, taken off for the bullets of a bleed.
  //   Hollow Point up close → strong strikes → wound → bullets: with somebody in reach E is Blade Stance.
  //   Sanctuary → Restock: out of rounds or cut off from the circle, back through whoever stands in the way.
  //   Deadly Focus → panic → the next combo, stronger.
  //   Hush: with nothing else ready, the quiet weapons; put away once there is something to detonate.

  /** Going back to the circle is worth being silenced for: it cuts somebody, or fills an empty gun with nothing else to press. */
  npcRestockWorth(t: Fighter): boolean {
    const s = this.sides.npc, n = this.api.npc;
    if (!this.canRestock('npc') || n.getCooldownRatio(MUTE_ID.focus) >= 1 || this.now - s.sanct!.born < 1200) return false;
    const vow = this.focused('npc', 'vow'), to = vow ? t : s.sanct!;
    const dx = to.x - n.x, dy = to.y - n.y, k = Phaser.Math.Clamp(((t.x - n.x) * dx + (t.y - n.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    if (vow && Math.hypot(dx, dy) > VOW_RESTOCK_PX + RESTOCK_R) return false;
    return Math.hypot(n.x + dx * k - t.x, n.y + dy * k - t.y) < RESTOCK_R || (s.rounds === 0 && s.strikes === 0);
  }

  /** Nothing else to press for a while, and the room to spend three seconds on it. */
  npcQuietWorth(t: Fighter): boolean {
    const s = this.sides.npc, n = this.api.npc;
    if (s.quiet || s.strikes || s.rounds || s.loadUntil || !this.hasHush('npc') || n.hp < n.maxHp * 0.35) return false;
    // Three seconds in, a few of shooting: whatever would be back before that is worth waiting for instead.
    const cold = n.getCooldownRatio(MUTE_ID.hollow) < 0.9 && n.getCooldownRatio(MUTE_ID.sanctuary) < 0.85 && n.getCooldownRatio(MUTE_ID.muffle) < 0.8;
    return cold && (Math.hypot(t.x - n.x, t.y - n.y) > 200 || Date.now() < t.silencedUntil);
  }

  private botQuiet(b: KitBot): string | null {
    const s = this.sides.npc, q = s.quiet!, t = b.target;
    if (q.phase === 'in') { b.moveToward(b.self.x * 2 - t.x, b.self.y * 2 - t.y); return null; }
    if (q.phase === 'out') return null;
    // Enough up to detonate, or Muffle is paid for: put them away.
    const ready = b.self.getCooldownRatio(MUTE_ID.focus) >= 1 && this.markCount('npc', t) >= 3;
    if (this.now - q.since > 6000 && (ready || b.self.getCooldownRatio(MUTE_ID.muffle) >= 1)) { this.doHush('npc'); return null; }
    if (!this.isWounded(t, 'npc') && b.dist > 120) this.throwKnife('npc', Math.atan2(b.aimY - b.self.y, b.aimX - b.self.x));
    // Empty, marked or already close: the flurry. Otherwise hose them from where they cannot reach.
    if (q.loadFrom || this.isMarked(t, 'npc') || b.dist < 150) b.moveToward(t.x, t.y, MELEE_R * 0.6);
    if (b.dist < BULLET_RANGE * 0.9) this.botTriggerUntil = this.now + 350;
    return null;
  }
  private botTriggerUntil = 0;

  /** The knife would pay off more than the gun right now: a hollow mark or slices on them. */
  npcWantsKnife(t: Fighter): boolean {
    return this.sides.npc.strikes > 0 || this.isMarked(t, 'npc') || this.sliceCount(t, 'npc') >= (this.focused('npc', 'silencer') ? 9 : 4);
  }

  /** Detonation is worth it: two or more marks, or one with a deep aura. */
  npcFocusWorth(t: Fighter): boolean {
    const n = this.markCount('npc', t);
    return n >= 2 || (n >= 1 && this.focusStacks('npc', t) >= 12);
  }

  /** The target stands where a Sanctuary at our feet would catch them. */
  npcSanctuaryWorth(t: Fighter): boolean {
    const n = this.api.npc;
    if (this.focused('npc', 'vow') && Math.hypot(t.x - n.x, t.y - n.y) < SANCT_R * 1.5) return !this.sides.npc.sanct;
    return !this.sides.npc.sanct && Math.hypot(t.x - n.x, t.y - n.y) < SANCT_R * 0.75;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const s = this.sides.npc;
    if (s.exec || s.barrage || s.dash || s.step) return null;
    if (s.quiet) return this.botQuiet(b);
    if (this.up('npc', 'click') && this.now >= this.botCanAt) {
      const want = b.dist > 170 && !this.isBleeding(t, 'npc');
      if (want !== s.can && !s.loadUntil && this.toggleCan('npc')) this.botCanAt = this.now + 6000;
    }

    if (!b.skipSpecials) {
      if (this.npcFocusWorth(t)) { const c = cast(MUTE_ID.focus); if (c) return c; }
      if (this.npcSanctuaryWorth(t)) { const c = cast(MUTE_ID.sanctuary); if (c) return c; }
      // Muffle: close in for the execution, or open up with the barrage from range.
      if (b.dist <= CLOSE_R - 30 || (b.dist > CLOSE_R + 40 && b.dist < BULLET_RANGE * 0.7)) {
        const c = cast(MUTE_ID.muffle, t.x, t.y);
        if (c) return c;
      }
      if (this.up('npc', 'e') && s.strikes === 0 && b.dist <= this.meleeR('npc') + 10) { const c = cast(MUTE_ID.hollow); if (c) return c; }
      if (this.npcRestockWorth(t) && this.doRestock('npc', t.x, t.y)) return null;
      if (this.npcQuietWorth(t) && this.doHush('npc')) return null;
      if (s.rounds === 0 && !s.loadUntil && b.dist > this.meleeR('npc') + 40) { const c = cast(MUTE_ID.hollow); if (c) return c; }
    }

    if (this.npcWantsKnife(t) && !this.isBleeding(t, 'npc')) {
      b.moveToward(t.x, t.y, MELEE_R * 0.6);
    } else if (s.sanct && this.focused('npc', 'vow')) {
      // Vow: keep them inside the circle.
      b.moveToward(t.x, t.y, MELEE_R * 0.6);
    } else if (this.focused('npc', 'backalley') && b.dist > ALLEY_MELEE_R - 20) {
      b.moveToward(t.x, t.y, ALLEY_MELEE_R - 30);
    } else if (this.isBleeding(t, 'npc') && b.dist < 200) {
      // Bleeding: back off and let the bullets do it.
      const self = b.self;
      b.moveToward(self.x - (t.x - self.x), self.y - (t.y - self.y), 0);
    }
    if (b.dist < BULLET_RANGE * 0.9) return cast(MUTE_ID.technique, t.x, t.y);
    return null;
  }
}
