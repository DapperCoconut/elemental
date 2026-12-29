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
  drawPlusMark, drawSanctuary, drawSilenceX, drawSlices, drawStab, drawStain,
} from './SilenceVisuals';
import { SilenceLens } from './SilenceLens';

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
/** Detonation damage by how many of the three marks are on the target (0…3). */
const DET_DMG = [0, 14, 32, 64];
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

const FX_MS = 260;

const FOCUS_IDS = ['mute-backalley', 'mute-vow', 'mute-silencer'];

interface Pt { x: number; y: number }
interface Bullet { x: number; y: number; vx: number; vy: number; traveled: number; hollow: boolean; barrage: boolean }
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
interface Fx { kind: 'stab' | 'muzzle' | 'det' | 'miss'; x: number; y: number; ang: number; born: number; seed: number; n: number; hollow: boolean }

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
}

const makeSide = (): Side => ({
  bullets: [], rounds: 0, loadStart: 0, loadUntil: 0, sanct: null, focus: null, barrage: null, dash: null, exec: null,
  fx: [], streaks: [],
});

interface Mark { by: Owner; until: number }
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
 * Online the owner's sim decides every hit; marks, slices, the aura, the execution and its
 * stabs travel to the victim as `mte-*` relays so they see them on themselves. Invasion: every
 * hit lands on husks; the npc slot is an ally and is never targeted.
 */
export class SilenceKit implements KitModule {
  readonly id = MUTE_ELEMENT_ID;
  private api: KitArenaApi;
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
  private holds = new Map<Fighter, number>();
  private stains: Stain[] = [];
  private drops: Drop[] = [];
  private greyFrom = 0;
  private greyEndAt = -Infinity;
  private ptrWas = false;
  private t = 0;

  constructor(api: KitArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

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

  /** How many of the three detonatable marks are on `t`: the hollow mark, silence, the aura. */
  markCount(owner: Owner, t: Fighter): number {
    return (this.isMarked(t, owner) ? 1 : 0)
      + (Date.now() < t.silencedUntil ? 1 : 0)
      + (this.focusStacks(owner, t) > 0 ? 1 : 0);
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
  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts, focus = true): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    let amount = dmg;
    if (focus) {
      const s = this.side(owner);
      if (!s.focus || s.focus.t !== t) s.focus = { t, stacks: 0, lastHit: this.now, tickAt: this.now + FOCUS_TICK_MS };
      amount *= 1 + FOCUS_PER * s.focus.stacks;
      s.focus.stacks = Math.min(FOCUS_MAX, s.focus.stacks + 1);
      s.focus.lastHit = this.now;
      this.relayFocus(owner);
    }
    t.takeDamage(Math.max(1, Math.round(amount)), { source: f, sourceX: f.x, sourceY: f.y, ...opts });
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
    const near = this.nearest(owner, f.x, f.y, this.meleeR(owner));
    if (near) {
      const ang = Math.atan2(near.y - f.y, near.x - f.x);
      if (this.focused(owner, 'backalley')) this.lunge(owner, near, ang);
      this.stab(owner, ang);
    } else this.shoot(owner, Math.atan2(ty - f.y, tx - f.x));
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

  private stab(owner: Owner, ang: number): void {
    const f = this.fighter(owner);
    this.addFx(owner, 'stab', f.x, f.y, ang);
    this.avatar(owner)?.play('punch', ang);
    const av = this.sil(owner);
    if (av) av.glint = 1;
    this.sfx(owner, 'stab', f.x, 1.15, 0.5);
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d > STAB_REACH + this.bodyR(t) + this.bodyR(f)) continue;
      const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - f.y, t.x - f.x) - ang));
      if (d > this.bodyR(f) + 6 && off > STAB_HALF) continue;
      this.stabHit(owner, t, this.stabDmg(owner), ang);
    }
  }

  /** A knife hit: doubled on a hollow-point mark, and it bursts every Muffle slice on them. */
  private stabHit(owner: Owner, t: Fighter, base: number, ang: number): void {
    let dmg = base * (this.isMarked(t, owner) ? MARK_MELEE_MULT : 1);
    const n = this.sliceCount(t, owner);
    if (n > 0) {
      dmg += n * SLICE_DMG;
      this.slices.delete(t);
      if (t === this.api.npc) this.relay(owner, 'mte-sl:0');
      this.spurt(t.x, t.y, ang, 4 + n, true);
      this.sfx(owner, 'slash', t.x, 0.8, 0.6);
    }
    if (this.isMarked(t, owner)) this.sfx(owner, 'crit', t.x, 1.2, 0.4);
    this.hit(owner, t, dmg);
    if (this.isBleeding(t)) this.spurt(t.x, t.y, ang, 4);
  }

  private shoot(owner: Owner, ang: number): void {
    const s = this.side(owner);
    if (this.now < s.loadUntil) return; // the gun is open: only the knife until it is loaded
    const hollow = s.rounds > 0;
    if (hollow) s.rounds--;
    this.fire(owner, ang, hollow, false);
  }

  private fire(owner: Owner, ang: number, hollow: boolean, barrage: boolean): void {
    const f = this.fighter(owner);
    const mx = f.x + Math.cos(ang) * 22;
    const my = f.y + Math.sin(ang) * 22;
    this.side(owner).bullets.push({
      x: mx, y: my, vx: Math.cos(ang) * BULLET_SPEED, vy: Math.sin(ang) * BULLET_SPEED, traveled: 0, hollow, barrage,
    });
    this.addFx(owner, 'muzzle', mx, my, ang, 0, hollow);
    this.sfx(owner, 'musket', f.x, hollow ? 1.3 : barrage ? 2 : 1.7, barrage ? 0.18 : 0.3);
  }

  /** E: open the gun and load five hollow points (1.5s). */
  doHollow(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.rounds = 0;
    s.loadStart = this.now;
    s.loadUntil = this.now + (this.focused(owner, 'silencer') ? SILENCER_LOAD_MS : LOAD_MS);
    this.avatar(owner)?.play('clap');
    this.sfx(owner, 'reload', f.x, 0.9, 0.55);
  }

  /** R: the knife into the floor — a black-and-white circle that silences whoever is inside. */
  doSanctuary(owner: Owner): void {
    const f = this.fighter(owner);
    this.side(owner).sanct = { x: f.x, y: f.y + 8, born: this.now, seed: Math.random() * 10 };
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
      const dmg = (DET_DMG[n] + stacks * DET_FOCUS_PER) * (1 + FOCUS_PER * stacks);
      blows.push({ t, n, dmg });
    }
    for (const b of blows) {
      this.hit(owner, b.t, b.dmg, b.n >= 3 ? { pierce: true } : undefined, false);
      this.marks.delete(b.t);
      if (s.focus?.t === b.t) s.focus = null;
      this.addFx(owner, 'det', b.t.x, b.t.y, 0, b.n);
      this.sfx(owner, b.n >= 3 ? 'explosion-medium' : 'crit', b.t.x, b.n >= 3 ? 1.3 : 0.9, 0.5 + b.n * 0.1);
      if (b.n >= 3) this.api.scene.cameras.main.shake(120, 0.004);
      if (b.t === this.api.npc) this.relay(owner, `mte-dt:${b.n}`);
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

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    this.sides = { player: makeSide(), npc: makeSide() };
    this.marks.clear();
    this.slices.clear();
    this.bleeds.clear();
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
    return !!(s.bullets.length || s.sanct || s.focus || s.barrage || s.dash || s.exec || s.fx.length || s.streaks.length);
  }

  private idle(): boolean {
    if (this.isMute('player') || this.isMute('npc')) return false;
    if (this.marks.size || this.slices.size || this.bleeds.size || this.stains.length || this.drops.length) return false;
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
      this.tickExec(owner);
      this.tickEffects(owner);
    }
    this.tickStatuses();
    this.tickBlood(dt);
    this.draw();
    this.updateAvatars(delta);
  }

  /** The Silence on this side is gone: the knife comes out of the floor, the gun goes quiet. */
  private dropSide(owner: Owner): void {
    const s = this.side(owner);
    s.sanct = null;
    s.barrage = null;
    s.dash = null;
    s.rounds = 0;
    s.loadUntil = 0;
    if (s.exec && !s.exec.remote) this.endExec(owner, false);
    s.focus = null;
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
      p.traveled += BULLET_SPEED * dt;
      let done = p.traveled >= BULLET_RANGE || p.x < b.left || p.x > b.right || p.y < b.top || p.y > b.bottom;
      if (!done) {
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - p.x, t.y - p.y) > this.bodyR(t) + 4) continue;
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
    let dmg = p.hollow ? HOLLOW_DMG : p.barrage ? BARRAGE_DMG : this.focused(owner, 'backalley') ? ALLEY_BULLET_DMG : BULLET_DMG;
    if (this.isBleeding(t, owner)) dmg += Math.min(BLEED_CAP, t.maxHp * BLEED_PCT);
    this.hit(owner, t, dmg, p.hollow ? { trueDamage: true } : undefined);
    if (p.hollow) this.mark(owner, t);
    if (p.barrage || this.focused(owner, 'silencer')) this.addSlice(owner, t);
  }

  private tickSanctuary(owner: Owner): void {
    const s = this.side(owner);
    const z = s.sanct;
    if (!z) return;
    if (this.now - z.born > this.sanctMs(owner)) { s.sanct = null; return; }
    if (this.focused(owner, 'vow')) { const f = this.fighter(owner); z.x = f.x; z.y = f.y + 8; }
    // Silence whoever stands inside — on the machine that owns their body (no relay needed:
    // the Sanctuary is cast on both machines).
    const wall = Date.now();
    for (const t of this.targetsOf(owner)) {
      if (!this.owns(t)) continue;
      if (Math.hypot(t.x - z.x, t.y - z.y) > splashOf(this.fighter(owner), SANCT_R) + this.bodyR(t) * 0.5) continue;
      t.silencedUntil = Math.max(t.silencedUntil, wall + SILENCE_TICK_MS);
    }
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
    s.fx = s.fx.filter((e) => now - e.born < (e.kind === 'det' ? DET_FX_MS : FX_MS));
    s.streaks = s.streaks.filter((l) => now - l.born < 240);
  }

  private tickStatuses(): void {
    const now = this.now;
    for (const [f, m] of this.marks) if (!this.alive(f) || now >= m.until) this.marks.delete(f);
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
    const wall = Date.now();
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
      for (const b of s.bullets) drawBullet(ag, col, b.x, b.y, Math.atan2(b.vy, b.vx), b.hollow, b.barrage);

      for (const e of s.fx) {
        const k = (now - e.born) / (e.kind === 'det' ? DET_FX_MS : FX_MS);
        if (e.kind === 'stab') drawStab(ag, col, e.x, e.y, e.ang, STAB_REACH, k, e.seed);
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

      // Silenced enemies of a Silence user get the grey X.
      if (this.isMute(owner) || s.sanct) {
        for (const e of this.targetsOf(owner)) {
          if (wall < e.silencedUntil && e.visible) drawSilenceX(ag, col, e.x, e.y, this.bodyR(e), t, 1);
        }
      }

      // Rounds left: five little white bullets under the gunman.
      if (this.isMute(owner) && this.alive(f) && f.visible && s.rounds > 0) {
        for (let i = 0; i < s.rounds; i++) {
          const px = f.x - (s.rounds > ROUNDS ? s.rounds - 1 : ROUNDS - 1) * 3 + i * 6;
          ag.fillStyle(col(SIL.ink), 0.8);
          ag.fillRect(px - 1.8, f.y + 27, 3.6, 7);
          ag.fillStyle(col(SIL.hollow), 1);
          ag.fillRect(px - 1.2, f.y + 27.5, 2.4, 6);
        }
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
    for (const [f, m] of this.marks) {
      if (!f.visible) continue;
      drawPlusMark(ag, this.col(m.by), f.x, f.y, this.bodyR(f), t, Math.min(1, (m.until - now) / 400));
    }
    for (const [f, s] of this.slices) {
      if (f.visible) drawSlices(ag, this.col(s.by), f.x, f.y, this.bodyR(f), s.n, t, 1);
    }

    this.lens?.update(this.greyAmount(), [bg, dg], zones);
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
      av.setMastered(false);
      av.setHold(s.barrage ? 'gun' : null, ang);
      if (av instanceof SilenceAvatar) {
        av.hollow = s.rounds > 0;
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
    const { eKey, rKey, fKey, qKey } = this.api;
    const s = this.sides.player;

    const down = pointer.leftButtonDown();
    const clicked = down && !this.ptrWas;
    this.ptrWas = down;

    // Mid-execution the click (or Q) answers the ring, and nothing else is pressed.
    if (s.exec) {
      if (clicked || just(qKey)) this.answer('player');
      return;
    }
    if (s.barrage || s.dash) return;

    // Holding the button keeps attacking as the cooldown allows.
    if (down) p.castAbility(MUTE_ID.technique, ctx());
    if (just(eKey) && !s.loadUntil) p.castAbility(MUTE_ID.hollow, ctx());
    if (just(rKey)) p.castAbility(MUTE_ID.sanctuary, ctx());
    if (just(fKey) && this.canFocus('player')) p.castAbility(MUTE_ID.focus, ctx());
    if (just(qKey)) p.castAbility(MUTE_ID.muffle, ctx());
  }

  isPlayerControlLost(): boolean {
    const me = this.api.player;
    const until = me ? this.holds.get(me) : undefined;
    return until !== undefined && this.now < until;
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    const s = this.sides.npc;
    return !!(s.barrage || s.dash || s.exec) || this.sides.player.exec?.victim === n;
  }

  /** Loaded hollow points sit on the click, which fires them. */
  getCharges(abilityId: string): AbilityCharges | null {
    const s = this.sides.player;
    return abilityId === MUTE_ID.technique && s.rounds > 0 ? { have: s.rounds, max: this.roundsMax('player') } : null;
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === MUTE_ID.hollow && s.loadUntil) return Phaser.Math.Clamp((time - s.loadStart) / (s.loadUntil - s.loadStart), 0, 1);
    return null;
  }

  /** Online pseudo-casts: anything `mte-`. They all describe what the npc's Silence did to us. */
  replayNet(id: string): boolean {
    if (!id.startsWith('mte-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const me = this.api.player;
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
      case 'mte-dt':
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

  /** The knife would pay off more than the gun right now: a hollow mark or slices on them. */
  npcWantsKnife(t: Fighter): boolean {
    return this.isMarked(t, 'npc') || this.sliceCount(t, 'npc') >= (this.focused('npc', 'silencer') ? 9 : 4);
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
    if (s.exec || s.barrage || s.dash) return null;

    if (!b.skipSpecials) {
      if (this.npcFocusWorth(t)) { const c = cast(MUTE_ID.focus); if (c) return c; }
      if (this.npcSanctuaryWorth(t)) { const c = cast(MUTE_ID.sanctuary); if (c) return c; }
      // Muffle: close in for the execution, or open up with the barrage from range.
      if (b.dist <= CLOSE_R - 30 || (b.dist > CLOSE_R + 40 && b.dist < BULLET_RANGE * 0.7)) {
        const c = cast(MUTE_ID.muffle, t.x, t.y);
        if (c) return c;
      }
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
