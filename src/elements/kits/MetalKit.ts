import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';
import { BodySection } from '../../entities/BodySection';
import { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { MetalAvatar } from './MetalKnight';
import {
  METAL, MetalFx, Pt, bloodDrop, bloodOrb, chainRun, drawChakram, drawScrapShield, drawSiphon, drawSpear, drawStab, drawSwing, flailHead,
} from './MetalVisuals';

const BOTH: Owner[] = ['player', 'npc'];
type ColorFn = (base: number) => number;

export const METAL_ELEMENT_ID = 'metal';
export const METAL_ID = {
  click: 'metal-slash',
  e: 'metal-siphon',
  r: 'metal-chakram',
  f: 'metal-scrap-shield',
  q: 'metal-bloodsteel',
};
export const BLOOD_LETTER_ID = 'blood-letter';

// ── Blood on the floor ────────────────────────────────────────────────────────
/** Small, medium, large. Two of a size make one of the next, so a merge never loses blood. */
type Tier = 0 | 1 | 2;
export const PUDDLE_R = [13, 21, 33];
const PUDDLE_BLOOD = [4, 8, 16];
const PUDDLE_CAP = 36;
/** Two puddles run together when the gap between their edges is under this. */
const MERGE_GAP = 8;
const MERGE_SPEED = 120;
const SWALLOW_R = 18;

// ── Click ─────────────────────────────────────────────────────────────────────
const SLASH_CD = 600;
const SLASH_DMG = 25;
const SLASH_R = 90;
const SLASH_KNOCK = 350;
const SWING_MS = 260;
/** Click+: slice, slice back, stab. */
const COMBO_AT = [0, 170, 360];
const COMBO_CD = 1000;
const COMBO_SLICE = 16;
const COMBO_STAB = 24;
const STAB_REACH = 96;
const STAB_SPEED = 640;
const STAB_MS = 170;

// ── E: Blood Siphon ───────────────────────────────────────────────────────────
const SIPHON_MS = 3000;
const SIPHON_RANGE = 330;
const SIPHON_HALF = Phaser.Math.DegToRad(32);
const SIPHON_PULL = 250;
const SIPHON_WALK = 0.85;
/** E+: Sanguine Strike. */
const DRAIN_GAP = 300;
const DRAIN_RANGE = 240;
const DRAIN_DMG = 3;
const DRAIN_HEAL = 2;
const STRIKE_DMG = 6;
const STRIKE_PER = 0.4;
const STRIKE_HEAL = 6;

// ── R: Chakram ────────────────────────────────────────────────────────────────
const CHAKRAM_DMG = 20;
const CHAKRAM_R = 15;
const CHAKRAM_SPEED = 620;
const CHAKRAM_RANGE = 420;
const CHAKRAM_SEEK = 260;
const CHAKRAM_BOUNCES = 4;
const CHAKRAM_LIFE = 7000;
/** R+: Slice Bounce. */
const SLICE_R = 95;
const SLICES_MAX = 3;
const SLICE_POWER = 1.15;

// ── F: Scrap Shield ───────────────────────────────────────────────────────────
const SHIELD_MS = 3000;
/** F+: Blood Clot. */
const CLOT_MS = [400, 800, 1600];
const CLOT_MS_MAX = 4000;
const CLOT_RANGE = 260;
const CLOT_PULL = 340;

// ── Q: Bloodsteel ─────────────────────────────────────────────────────────────
const ARMOR_BASE = 50;
const ARMOR_MAX = 170;
const ARMOR_DROP = 20;
const SHRAPNEL_N = 6;
const SHRAPNEL_DMG = 7;
const SHRAPNEL_SPEED = 430;
const SHRAPNEL_RANGE = 380;
const GATHER_MS = 480;
/** Q+: Bloodborne. */
const BORNE_TEMPO = 0.5;
const BORNE_LEECH = 0.35;

// ── Mastery: the flail ────────────────────────────────────────────────────────
const FLAIL_R = 13;
/** Slack chain up to here; past it the chain is taut. It pays out further the faster the head goes. */
const FLAIL_CHAIN = 112;
const FLAIL_PAYOUT = 80;
const FLAIL_REST = 46;
const FLAIL_VMAX = 1250;
const FLAIL_VHIT = 170;
const FLAIL_DMG_LO = 4;
const FLAIL_DMG_HI = 34;
const FLAIL_HIT_CD = 350;
const FLAIL_BLOOD = 1.35;
const FLAIL_BOUNCES = 4;
const POWER_MAX = 2.5;
const BLOOD_CHAKRAM = 1.4;
const RICOCHETS = 4;
const RICOCHET_R = 220;

// ── Mastery: Blood Letter ─────────────────────────────────────────────────────
const SPEAR_CD = 10000;
const SPEAR_LEN = 165;
const SPEAR_THRUST = 130;
const SPEAR_BACK = 170;
const SPEAR_MS = 3000;
const SPEAR_DMG = 18;
const SPEAR_TICK = 250;
const SPEAR_TICK_DMG = 3;
const SPEAR_DRIP = 700;
const SPEAR_TURN = 4.5;
const BLEED_MS = 15000;
const BLEED_DRIP = 2500;

const KNOCK_MS = 200;

// ── Focuses ───────────────────────────────────────────────────────────────────
/** Wrecker: the chakram is the weapon. */
const WRECKER_CHAKRAM = 1.4;
const WRECKER_BLADE = 0.65;
const WRECKER_RANGE = 1.35;
const WRECKER_BOUNCES = 2;
/** Bloodletter: every cut bleeds, and blood is worth more. */
const LETTER_BLEED = 3;
const LETTER_MS = 6000;
const LETTER_WORTH = 1.4;
const LETTER_SIPHON = 2000;
/** Ironblood: heavier plate that bursts more often. */
const IRON_BONUS = 40;
const IRON_DROP = 14;
const IRON_HEAL = 0.5;

const SYNC_MS = 220;
const FLAIL_SYNC_MS = 120;

export interface MetalArenaApi extends KitArenaApi {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
}

interface Puddle {
  id: number; owner: Owner; x: number; y: number; tier: Tier; seed: number;
  /** Drawn radius, easing to its tier's. */
  r: number;
  /** Running into this one. */
  into: number;
  pullAt: number; dir: number;
  /** Replica: where the owner's machine says it is. */
  tx: number; ty: number;
}
interface Swing { kind: 'slash' | 'stab'; start: number; ms: number; ang: number; dir: number; reach: number }
interface Siphon { until: number; nextDrain: number; eaten: number; drained: Map<Fighter, number> }
interface Shield { start: number; until: number; extra: number; clot: number; hold: boolean; nextDrip: number; hitAt: number }
interface Spear { start: number; ang: number; len: number; stuckAt: number; backAt: number; nextTick: number; nextDrip: number; hit: Set<Fighter>; pushed: boolean }
interface Flail { x: number; y: number; vx: number; vy: number; spin: number; hx: number; hy: number; hits: Map<Fighter, number>; sentAt: number }
interface Side {
  swing: Swing | null;
  combo: { next: number; start: number; tempo: number } | null;
  comboReadyAt: number;
  stab: { ang: number; until: number; hit: Set<Fighter> } | null;
  siphon: Siphon | null;
  shield: Shield | null;
  /** Bloodsteel was on last frame. */
  armored: boolean;
  armorMax: number;
  /** Blood health lost since the last drop. */
  bled: number;
  bursts: number;
  spear: Spear | null;
  spearReadyAt: number;
  flail: Flail | null;
  healCarry: number;
  /** Bot: where it is pointing the siphon. */
  aim: Pt | null;
  /** Bot: it has decided to meet its chakram with the sword, until then. */
  sliceBy: number;
}
const makeSide = (): Side => ({
  swing: null, combo: null, comboReadyAt: 0, stab: null, siphon: null, shield: null, armored: false, armorMax: ARMOR_BASE, bled: 0,
  bursts: 0, spear: null, spearReadyAt: 0, flail: null, healCarry: 0, aim: null, sliceBy: 0,
});
interface Chakram {
  id: number; owner: Owner; x: number; y: number; vx: number; vy: number;
  state: 'out' | 'seek' | 'puddle' | 'back';
  target: Fighter | null; pool: number;
  /** Who it last cut: a puddle throws it back at them. */
  last: Fighter | null;
  hit: Set<Fighter>; bled: Set<Fighter>; pools: Set<number>;
  left: number; power: number; blood: boolean;
  bounces: number; slices: number; flails: number; ricochets: number; flailAt: number; born: number;
}
interface Bleed { by: Owner; until: number; nextDrip: number; nextTick: number; dmg: number }
interface Gather { owner: Owner; x: number; y: number; r: number; start: number }
interface Shove { vx: number; vy: number; until: number }

/**
 * Metal — a knight who fights knee-deep in blood. Rebuilt 2026-12-27.
 *
 * There is no blood bar: blood is **puddles**, small, medium and large, that stay on the floor until
 * something drinks them; two of a size lying close run together into the next size up.
 *
 * - **Slash** (click): a sweep that drips a small puddle. Click+ is a three-part combo per click:
 *   slice, slice back, and a stab that carries him forward.
 * - **Blood Siphon** (E): 3s of an orb dragging in puddles down a cone, healing him. E+ (Sanguine
 *   Strike) drags blood out of enemies in the cone too, then hits them with it.
 * - **Chakram** (R): cuts, leaves a medium puddle, bounces between enemies and comes home. R+ (Slice
 *   Bounce): a swing as it comes home sends it out again, three times.
 * - **Scrap Shield** (F): nothing lands for 3s. F+ (Blood Clot): held, it drinks nearby puddles to last
 *   longer, and spills blood for every hit it stops.
 * - **Bloodsteel** (Q): every puddle in the arena becomes `Fighter.bloodHp`, blood health past max
 *   health. Losing it spills puddles and shrapnel. Q+ (Bloodborne): the sword is bloodsteel for as long
 *   as the armour holds: twice as fast, and what it deals comes back as blood health.
 * - **Mastery**: a flail on a loose chain that anything he swings can knock about and that bats
 *   chakrams on harder; and Blood Letter, a spear that stays in and makes them bleed puddles.
 *
 * "Armoured" is always `bloodHp > 0`; nothing stores it separately, so whatever strips the health
 * strips the armour.
 *
 * Online, the owner's machine decides everything about its own blood, chakrams and flail, and relays
 * `mtl-`: `pd:list` every puddle, `ck:…` a chakram's new course, `cx:id` it is
 * gone, `sw:kind:ang:dir` a combo swing, `sh:ms:clot:hold` the shield, `sp:x:y:n:seed` shrapnel, `fl:x:y:vx:vy` the
 * flail, `bl:ang` / `bs` the spear out / stuck, `bd:ms` you are bleeding, `kb:ang:v` shove you, `ss` strike.
 */
export class MetalKit implements KitModule {
  readonly id = METAL_ELEMENT_ID;
  private avatars: Record<Owner, BaseAvatar | null> = { player: null, npc: null };
  private fxs: Partial<Record<Owner, MetalFx>> = {};
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private puddles: Puddle[] = [];
  private chakrams: Chakram[] = [];
  private shrapnel = new Map<Projectile, { owner: Owner; left: number }>();
  private bleeds = new Map<Fighter, Bleed>();
  private gathers: Gather[] = [];
  private shoves = new Map<Fighter, Shove>();
  /** Work a hit asked for from inside `takeDamage`; done on the next update. */
  private pending: Array<() => void> = [];
  private absorbers = new Map<Fighter, (amount: number) => boolean>();
  private bloodHooks = new Map<Fighter, (spent: number) => void>();
  private nextId = 1;
  private sentPuddles = '';
  private sentAt = 0;

  constructor(private api: MetalArenaApi) {}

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
  private col(owner: Owner): ColorFn { return (base) => this.api.color(owner, base); }
  private fx(owner: Owner): MetalFx { return this.fxs[owner] ??= new MetalFx(this.api.scene, this.col(owner)); }
  private up(owner: Owner, slot: string): boolean { return this.api.hasUpgrade(owner, slot); }
  private focus(owner: Owner, name: 'wrecker' | 'bloodletter' | 'ironblood'): boolean { return this.api.hasFocus(owner, `metal-${name}`); }

  isMetal(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return (owner === 'player' ? this.api.elementId : this.api.npcElementId) === METAL_ELEMENT_ID;
  }
  private mastered(owner: Owner): boolean {
    return this.isMetal(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn());
  }
  private hasSpear(owner: Owner): boolean {
    if (!this.mastered(owner)) return false;
    return (owner === 'player' ? this.api.masteryBind('shift') : this.api.npcMasteryBind('shift')) === BLOOD_LETTER_ID;
  }

  /** This sim decides `owner`'s hits: always our own; the npc's only when it is a local bot. */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }
  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }
  private nearest(owner: Owner, x: number, y: number, max = Infinity, skip?: Set<Fighter>): Fighter | null {
    let best: Fighter | null = null;
    let bd = max;
    for (const f of this.targetsOf(owner)) {
      if (skip?.has(this.root(f))) continue;
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }
  private aimPoint(owner: Owner): Pt {
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const f = this.fighter(owner);
    const s = this.side(owner);
    if (s.siphon && s.aim) return s.aim;
    const t = this.online ? null : this.nearest(owner, f.x, f.y);
    return t ?? { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }
  private aimAngle(owner: Owner): number {
    const f = this.fighter(owner);
    const p = this.aimPoint(owner);
    return Math.atan2(p.y - f.y, p.x - f.x);
  }
  private clamp(x: number, y: number, pad = 18): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }
  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }
  private shake(owner: Owner, ms: number, k: number): void {
    if (owner === 'player' || !this.api.isInvasion) this.api.scene.cameras.main.shake(ms, k);
  }
  private record(owner: Owner, key: string, n = 1): void {
    if (owner === 'player' && n > 0 && this.isMetal('player')) this.api.addMasteryStat(key, n);
  }

  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, o: { aoe?: boolean; dot?: boolean } = {}): void {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return;
    t.lastDamageOwner = owner;
    t.takeDamage(Math.max(1, Math.round(base)), { source: this.fighter(owner), sourceX: x, sourceY: y, aoe: o.aoe, dot: o.dot });
    if (this.armored(owner) && !this.alive(t)) this.record(owner, 'bloodBladeKills');
  }

  private knock(by: Owner, t: Fighter, ang: number, v: number, relayed = false): void {
    if (t.knockbackImmune || t.unstoppable || v <= 0) return;
    if (!this.owns(t)) {
      if (this.simulates(by) && !relayed) this.send(`mtl-kb:${(Math.PI - ang).toFixed(3)}:${Math.round(v)}`);
      return;
    }
    if (!relayed && !this.simulates(by)) return;
    this.shoves.set(t, { vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, until: this.now + KNOCK_MS });
  }
  private tickShoves(dt: number): void {
    for (const [t, s] of this.shoves) {
      if (!this.alive(t) || this.now >= s.until) { this.shoves.delete(t); continue; }
      if (t === this.api.player) continue; // rides playerVelocity
      const p = this.clamp(t.x + s.vx * dt, t.y + s.vy * dt, 20);
      t.setPosition(p.x, p.y);
    }
  }

  private healSelf(owner: Owner, amount: number): void {
    const f = this.fighter(owner);
    if (!this.simulates(owner) || !this.owns(f) || !this.alive(f)) return;
    const s = this.side(owner);
    s.healCarry += amount * (this.focus(owner, 'ironblood') ? IRON_HEAL : 1);
    const n = Math.floor(s.healCarry + 1e-6);
    if (n <= 0) return;
    s.healCarry -= n;
    const before = f.hp;
    f.heal(n);
    this.record(owner, 'transfusionHealed', Math.round(f.hp - before));
  }

  // ── Puddles ────────────────────────────────────────────────────────────────

  private worth(owner: Owner, tier: Tier): number { return PUDDLE_BLOOD[tier] * (this.focus(owner, 'bloodletter') ? LETTER_WORTH : 1); }
  puddlesOf(owner: Owner): Puddle[] { return this.puddles.filter((p) => p.owner === owner); }

  /** Spill a puddle. Only the owner's machine does; the other one is told. */
  private spill(owner: Owner, x: number, y: number, tier: Tier): Puddle | null {
    if (!this.simulates(owner)) return null;
    const c = this.clamp(x + (Math.random() - 0.5) * 16, y + (Math.random() - 0.5) * 16, 14);
    const mine = this.puddlesOf(owner);
    if (mine.length >= PUDDLE_CAP) {
      const old = mine.find((p) => p.tier === 0) ?? mine[0];
      this.puddles.splice(this.puddles.indexOf(old), 1);
    }
    const p: Puddle = { id: this.nextId++, owner, x: c.x, y: c.y, tier, seed: Math.random() * 10, r: 3, into: 0, pullAt: -9999, dir: 0, tx: c.x, ty: c.y };
    this.puddles.push(p);
    this.fx(owner).spray(c.x, c.y, 3 + tier * 3, { speed: 90 + tier * 40, size: 2.6 + tier * 0.5, life: 420, depth: 3 });
    return p;
  }
  private drop(p: Puddle): void {
    const i = this.puddles.indexOf(p);
    if (i >= 0) this.puddles.splice(i, 1);
  }
  /** Drag a puddle toward a point; true once it is there. */
  private pull(p: Puddle, x: number, y: number, step: number): boolean {
    p.pullAt = this.now;
    p.into = 0;
    const d = Math.hypot(x - p.x, y - p.y);
    p.dir = Math.atan2(y - p.y, x - p.x);
    if (d <= Math.max(SWALLOW_R, step)) return true;
    p.x += Math.cos(p.dir) * step;
    p.y += Math.sin(p.dir) * step;
    return false;
  }

  private tickPuddles(dt: number): void {
    for (const p of this.puddles) {
      p.r += (PUDDLE_R[p.tier] - p.r) * Math.min(1, dt * 9);
      if (this.simulates(p.owner)) continue;
      const d = Math.hypot(p.tx - p.x, p.ty - p.y);
      if (d > 1.5) { p.dir = Math.atan2(p.ty - p.y, p.tx - p.x); if (d > 12) p.pullAt = this.now; }
      const k = Math.min(1, dt * 9);
      p.x += (p.tx - p.x) * k;
      p.y += (p.ty - p.y) * k;
    }
    // Two of a size lying close run together.
    for (let i = 0; i < this.puddles.length; i++) {
      const a = this.puddles[i];
      if (!this.simulates(a.owner) || a.tier === 2 || a.into || this.now - a.pullAt < 200) continue;
      if (this.puddles.some((q) => q.into === a.id)) continue;
      for (let j = i + 1; j < this.puddles.length; j++) {
        const b = this.puddles[j];
        if (b.owner !== a.owner || b.tier !== a.tier || b.into || this.now - b.pullAt < 200) continue;
        if (this.puddles.some((q) => q.into === b.id)) continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) < PUDDLE_R[a.tier] * 2 + MERGE_GAP) { b.into = a.id; break; }
      }
    }
    for (const b of [...this.puddles]) {
      if (!b.into) continue;
      const a = this.puddles.find((q) => q.id === b.into);
      if (!a || a.tier !== b.tier || this.now - a.pullAt < 200) { b.into = 0; continue; }
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const step = Math.min(d / 2, MERGE_SPEED * dt);
      const q = Math.atan2(a.y - b.y, a.x - b.x);
      b.x += Math.cos(q) * step; b.y += Math.sin(q) * step;
      a.x -= Math.cos(q) * step; a.y -= Math.sin(q) * step;
      if (d > 7) continue;
      a.tier = (a.tier + 1) as Tier;
      this.drop(b);
      this.fx(a.owner).ring(a.x, a.y, 6, PUDDLE_R[a.tier] + 6, METAL.crimson, 260, 3, 3);
    }
  }

  /** Every puddle of ours, for the other machine. */
  private syncPuddles(): void {
    if (!this.online || !this.isMetal('player') || this.now - this.sentAt < SYNC_MS) return;
    const list = this.puddlesOf('player').map((p) => `${p.id},${p.tier},${Math.round(p.x)},${Math.round(p.y)}`).join(';');
    if (list === this.sentPuddles) return;
    this.sentPuddles = list;
    this.sentAt = this.now;
    this.send(`mtl-pd:${list}`);
  }
  private readPuddles(list: string): void {
    const keep = new Set<number>();
    for (const e of list ? list.split(';') : []) {
      const [id, tier, x, y] = e.split(',').map(Number);
      if (![id, tier, x, y].every(Number.isFinite)) continue;
      keep.add(-id);
      const t = Phaser.Math.Clamp(Math.round(tier), 0, 2) as Tier;
      const p = this.puddles.find((q) => q.owner === 'npc' && q.id === -id);
      if (p) { p.tier = t; p.tx = this.mx(x); p.ty = y; }
      else this.puddles.push({ id: -id, owner: 'npc', x: this.mx(x), y, tier: t, seed: (id * 1.37) % 10, r: 3, into: 0, pullAt: -9999, dir: 0, tx: this.mx(x), ty: y });
    }
    this.puddles = this.puddles.filter((p) => p.owner !== 'npc' || keep.has(p.id));
  }

  // ── Click: Slash, and the combo ────────────────────────────────────────────

  /** Bloodborne: the sword in his hand is bloodsteel. */
  private borne(owner: Owner): boolean { return this.armored(owner) && this.up(owner, 'q'); }

  doClick(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    const tempo = this.borne(owner) ? BORNE_TEMPO : 1;
    if (tempo < 1) f.reduceCooldown(METAL_ID.click, SLASH_CD * (1 - tempo));
    if (this.up(owner, 'click')) {
      // On a replica the swings themselves are relayed, each with its own aim.
      if (!this.simulates(owner) || s.combo) return;
      s.combo = { next: 0, start: this.now, tempo };
      s.comboReadyAt = this.now + COMBO_CD * tempo;
      this.tickCombo(owner);
      return;
    }
    this.slash(owner, Math.atan2(ty - f.y, tx - f.x), 1, SLASH_DMG, SLASH_KNOCK, SWING_MS * (tempo < 1 ? 0.7 : 1));
  }

  private tickCombo(owner: Owner): void {
    const s = this.side(owner);
    const c = s.combo;
    if (!c) return;
    if (!this.isMetal(owner) || !this.alive(this.fighter(owner))) { s.combo = null; return; }
    while (s.combo && this.now >= c.start + COMBO_AT[c.next] * c.tempo) {
      const ang = this.aimAngle(owner);
      if (c.next < 2) this.slash(owner, ang, c.next ? -1 : 1, COMBO_SLICE, 60, SWING_MS * (c.tempo < 1 ? 0.6 : 0.85));
      else this.stab(owner, ang);
      if (owner === 'player') this.send(`mtl-sw:${c.next}:${(Math.PI - ang).toFixed(3)}`);
      if (++c.next > 2) s.combo = null;
    }
  }

  /** Everything a blade of his does to whoever it lands on. */
  private cut(owner: Owner, t: Fighter, dmg: number, ang: number, knock: number): void {
    const f = this.fighter(owner);
    const n = dmg * (this.focus(owner, 'wrecker') ? WRECKER_BLADE : 1);
    const x = t.x, y = t.y;
    this.hurt(owner, t, n, f.x, f.y);
    this.knock(owner, this.root(t), Math.atan2(y - f.y, x - f.x), knock);
    if (this.focus(owner, 'bloodletter')) this.bleed(owner, this.root(t), LETTER_MS, LETTER_BLEED);
    if (this.borne(owner) && this.owns(f)) f.bloodHp = Math.min(ARMOR_MAX, f.bloodHp + n * BORNE_LEECH);
    const fx = this.fx(owner);
    fx.spray(x, y, 5 + Math.round(n / 7), { speed: 200 + n * 2, angle: ang, spread: 0.9, size: 3.6 });
    fx.sparks(x, y, 4, ang, 10);
    this.sfx(owner, 'stab', x, 1.15, 0.45);
  }

  private slash(owner: Owner, ang: number, dir: number, dmg: number, knock: number, ms: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    s.swing = { kind: 'slash', start: this.now, ms, ang, dir, reach: SLASH_R + 6 };
    this.avatars[owner]?.play('sweep', ang, ms + 80);
    this.sfx(owner, 'whoosh', f.x, dir > 0 ? 1.1 : 1.3, 0.35);
    let bled: Fighter | null = null;
    if (this.simulates(owner)) {
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - f.x, t.y - f.y) > SLASH_R + Math.max(0, this.bodyR(t) - 20)) continue;
        bled ??= t;
        this.cut(owner, t, dmg, ang, knock);
      }
    }
    if (bled) this.spill(owner, bled.x, bled.y + 8, 0);
    else this.spill(owner, f.x + Math.cos(ang) * 58, f.y + Math.sin(ang) * 58, 0);
    // The blade drives the flail round the way it is going, and out.
    this.beatFlail(owner, ang, 420, 620 * dir, 2.1);
    this.sliceChakrams(owner);
  }

  /** The combo's third part: a dash behind the point. */
  private stab(owner: Owner, ang: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    s.swing = { kind: 'stab', start: this.now, ms: 300, ang, dir: 1, reach: STAB_REACH + 14 };
    s.stab = { ang, until: this.now + STAB_MS, hit: new Set() };
    this.avatars[owner]?.play('dash', ang, 300);
    this.sfx(owner, 'dash', f.x, 1.3, 0.5);
    this.spill(owner, f.x + Math.cos(ang) * 60, f.y + Math.sin(ang) * 60, 0);
    this.beatFlail(owner, ang, 900, 0, 1);
    this.sliceChakrams(owner);
  }

  private tickStab(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const d = s.stab;
    if (!d) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) { s.stab = null; return; }
    if (owner === 'npc' && this.owns(f) && !this.rooted(owner)) {
      const p = this.clamp(f.x + Math.cos(d.ang) * STAB_SPEED * dt, f.y + Math.sin(d.ang) * STAB_SPEED * dt, 20);
      f.setPosition(p.x, p.y);
    }
    if (this.simulates(owner)) {
      for (const t of this.targetsOf(owner)) {
        const body = this.root(t);
        if (d.hit.has(body) || this.offLine(f.x, f.y, d.ang, STAB_REACH, t) > this.bodyR(t) + 14) continue;
        d.hit.add(body);
        this.cut(owner, t, COMBO_STAB, d.ang, 420);
        this.shake(owner, 90, 0.004);
      }
    }
    if (this.now >= d.until) s.stab = null;
  }
  private rooted(owner: Owner): boolean { return this.api.speedMultOf(this.fighter(owner)) <= 0; }

  /** How far a body's centre is from a line `len` long out of (x, y). */
  private offLine(x: number, y: number, ang: number, len: number, t: { x: number; y: number }): number {
    const dx = t.x - x, dy = t.y - y;
    const along = Phaser.Math.Clamp(dx * Math.cos(ang) + dy * Math.sin(ang), 0, len);
    return Math.hypot(dx - Math.cos(ang) * along, dy - Math.sin(ang) * along);
  }

  // ── E: Blood Siphon ────────────────────────────────────────────────────────

  doE(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    s.aim = owner === 'npc' && this.simulates(owner) ? { x: tx, y: ty } : null;
    s.siphon = { until: this.now + (this.focus(owner, 'bloodletter') ? LETTER_SIPHON : SIPHON_MS), nextDrain: this.now + DRAIN_GAP, eaten: 0, drained: new Map() };
    this.sfx(owner, 'dark-drain', f.x, 1.2, 0.6);
  }

  private orbAt(owner: Owner): Pt & { ang: number } {
    const f = this.fighter(owner);
    const ang = this.aimAngle(owner);
    return { x: f.x + Math.cos(ang) * 36, y: f.y + Math.sin(ang) * 36, ang };
  }
  /** Inside the cone (anything right on the orb counts). */
  private inCone(o: Pt & { ang: number }, x: number, y: number, range: number, pad = 0): boolean {
    const d = Math.hypot(x - o.x, y - o.y);
    if (d < 34 + pad) return true;
    return d < range + pad && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - o.y, x - o.x) - o.ang)) < SIPHON_HALF + Math.atan2(pad, d);
  }

  private tickSiphon(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const z = s.siphon;
    if (!z) return;
    const f = this.fighter(owner);
    if (!this.isMetal(owner) || !this.alive(f)) { s.siphon = null; return; }
    const o = this.orbAt(owner);
    if (this.simulates(owner)) {
      for (const p of this.puddlesOf(owner)) {
        if (!this.inCone(o, p.x, p.y, SIPHON_RANGE, PUDDLE_R[p.tier] * 0.5)) continue;
        const near = 1 - Math.hypot(p.x - o.x, p.y - o.y) / SIPHON_RANGE;
        if (!this.pull(p, o.x, o.y, (SIPHON_PULL + 160 * near) * dt)) continue;
        this.drop(p);
        z.eaten += PUDDLE_BLOOD[p.tier];
        this.healSelf(owner, this.worth(owner, p.tier));
        this.fx(owner).ring(o.x, o.y, 8, 22 + p.tier * 8, METAL.rose, 200, 9, 3);
        this.sfx(owner, 'splash', o.x, 1.7 - p.tier * 0.25, 0.3);
      }
      while (this.up(owner, 'e') && this.now >= z.nextDrain) {
        z.nextDrain += DRAIN_GAP;
        for (const t of this.targetsOf(owner)) {
          if (!this.inCone(o, t.x, t.y, DRAIN_RANGE, this.bodyR(t))) continue;
          z.drained.set(this.root(t), (z.drained.get(this.root(t)) ?? 0) + DRAIN_DMG);
          this.hurt(owner, t, DRAIN_DMG, f.x, f.y);
          this.healSelf(owner, DRAIN_HEAL);
        }
      }
    }
    if (this.now < z.until) return;
    s.siphon = null;
    if (this.up(owner, 'e') && z.drained.size) {
      if (owner === 'player') this.send('mtl-ss');
      this.strike(owner, z.drained);
    }
  }

  /** E+: what was drawn out of them, thrown back as a fist of blood. */
  private strike(owner: Owner, drained: Map<Fighter, number>): void {
    const f = this.fighter(owner);
    this.avatars[owner]?.play('punch', this.aimAngle(owner), 340);
    this.sfx(owner, 'hit-heavy', f.x, 0.8, 0.8);
    for (const [t, taken] of drained) {
      if (!this.alive(t)) continue;
      const x = t.x, y = t.y, ang = Math.atan2(y - f.y, x - f.x);
      this.strikeFx(owner, x, y, ang);
      this.hurt(owner, t, STRIKE_DMG + taken * STRIKE_PER, f.x, f.y);
      this.healSelf(owner, STRIKE_HEAL);
      this.knock(owner, t, ang, 460);
      this.spill(owner, x, y + 8, 0);
    }
    this.shake(owner, 140, 0.007);
  }
  private strikeFx(owner: Owner, x: number, y: number, ang: number): void {
    const f = this.fighter(owner);
    const x0 = f.x, y0 = f.y;
    const tint = this.col(owner);
    this.fx(owner).anim(9, 170, (g, t) => {
      const px = x0 + (x - x0) * t, py = y0 + (y - y0) * t;
      for (let k = 4; k > 0; k--) bloodDrop(g, tint, px - Math.cos(ang) * k * 13, py - Math.sin(ang) * k * 13, ang, 10 - k * 1.6, METAL.gore, 0.8);
      bloodOrb(g, tint, px, py, 17, t * 3);
    });
    this.fx(owner).boom(x, y, 54, { color: METAL.crimson, shards: 0, spray: 14 });
  }

  // ── R: Chakram ─────────────────────────────────────────────────────────────

  doR(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.avatars[owner]?.play('punch', ang, 300);
    this.sfx(owner, 'space-slash', f.x, 1.3, 0.5);
    if (!this.simulates(owner)) return; // its flight is relayed
    const c: Chakram = {
      id: this.nextId++, owner, x: f.x + Math.cos(ang) * 24, y: f.y + Math.sin(ang) * 24, vx: 0, vy: 0, state: 'out', target: null, pool: 0, last: null,
      hit: new Set(), bled: new Set(), pools: new Set(), left: 0, power: 1, blood: false, bounces: 0, slices: 0, flails: 0, ricochets: 0, flailAt: 0, born: this.now,
    };
    this.chakrams.push(c);
    this.launch(c, ang);
  }

  /** Send a chakram out along `ang`, fresh. */
  private launch(c: Chakram, ang: number): void {
    c.state = 'out';
    c.target = null;
    c.hit.clear();
    c.bounces = 0;
    c.ricochets = 0;
    c.left = CHAKRAM_RANGE * (this.focus(c.owner, 'wrecker') ? WRECKER_RANGE : 1);
    this.steer(c, ang, CHAKRAM_SPEED * (1 + (c.power - 1) * 0.35));
  }
  private steer(c: Chakram, ang: number, speed: number): void {
    c.vx = Math.cos(ang) * speed;
    c.vy = Math.sin(ang) * speed;
    if (c.owner !== 'player') return;
    this.send(`mtl-ck:${c.id}:${Math.round(c.x)}:${Math.round(c.y)}:${Math.round(c.vx)}:${Math.round(c.vy)}:${c.state}:${c.power.toFixed(2)}:${c.blood ? 1 : 0}`);
  }
  private endChakram(c: Chakram): void {
    const i = this.chakrams.indexOf(c);
    if (i >= 0) this.chakrams.splice(i, 1);
    if (c.owner === 'player') this.send(`mtl-cx:${c.id}`);
  }

  private tickChakrams(dt: number): void {
    for (const c of [...this.chakrams]) {
      const f = this.fighter(c.owner);
      const speed = Math.hypot(c.vx, c.vy) || CHAKRAM_SPEED;
      const home = (x: number, y: number): void => { const a = Math.atan2(y - c.y, x - c.x); c.vx = Math.cos(a) * speed; c.vy = Math.sin(a) * speed; };
      if (!this.simulates(c.owner)) {
        // Replica: flies the course it was last given, bending toward whoever that course is for.
        if (c.state === 'back' && f) home(f.x, f.y);
        else if (c.state === 'seek') home(this.api.player.x, this.api.player.y);
        c.x += c.vx * dt; c.y += c.vy * dt;
        if (this.now - c.born > 2500) this.chakrams.splice(this.chakrams.indexOf(c), 1);
        continue;
      }
      if (!this.alive(f) || !this.isMetal(c.owner)) { this.endChakram(c); continue; }
      if (c.state !== 'back' && this.now - c.born > CHAKRAM_LIFE) this.recall(c);
      if (c.state === 'back') home(f.x, f.y);
      else if (c.state === 'seek') {
        if (!this.alive(c.target)) { this.next(c); continue; }
        home(c.target.x, c.target.y);
      } else if (c.state === 'puddle') {
        const p = this.puddles.find((q) => q.id === c.pool);
        if (!p) { this.rebound(c); continue; }
        home(p.x, p.y);
        if (Math.hypot(p.x - c.x, p.y - c.y) < speed * dt + 8) {
          this.fx(c.owner).ring(p.x, p.y, 8, PUDDLE_R[p.tier] + 16, METAL.rose, 260, 4, 4);
          this.fx(c.owner).spray(p.x, p.y, 9, { speed: 190, size: 3, life: 440 });
          this.sfx(c.owner, 'splash', p.x, 1.4, 0.4);
          this.rebound(c);
          continue;
        }
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.state === 'out') {
        c.left -= speed * dt;
        const b = this.api.bounds;
        if (c.left <= 0 || c.x < b.left + 10 || c.x > b.right - 10 || c.y < b.top + 10 || c.y > b.bottom - 10) { this.recall(c); continue; }
      }
      if (this.flailMeets(c)) continue;
      if (c.state === 'back') {
        const d = Math.hypot(f.x - c.x, f.y - c.y);
        const s = this.side(c.owner);
        if (d < SLICE_R && s.swing && this.now - s.swing.start < 160 && this.slice(c)) continue;
        if (d < 24) { this.sfx(c.owner, 'clang', f.x, 1.5, 0.3); this.endChakram(c); }
        continue;
      }
      if (c.state === 'puddle') continue;
      const t = this.targetsOf(c.owner).find((e) => !c.hit.has(this.root(e)) && Math.hypot(e.x - c.x, e.y - c.y) < CHAKRAM_R + this.bodyR(e));
      if (t) this.strikeWith(c, t);
    }
  }

  private strikeWith(c: Chakram, t: Fighter): void {
    const body = this.root(t);
    const x = t.x, y = t.y, ang = Math.atan2(c.vy, c.vx);
    c.hit.add(body);
    c.last = body;
    const wreck = this.focus(c.owner, 'wrecker') ? WRECKER_CHAKRAM : 1;
    this.hurt(c.owner, t, CHAKRAM_DMG * c.power * wreck * (c.blood ? BLOOD_CHAKRAM : 1), c.x, c.y);
    this.record(c.owner, 'flailHits');
    // One medium puddle out of each body per throw, however often it is cut.
    if (!c.bled.has(body)) {
      c.bled.add(body);
      const p = this.spill(c.owner, x, y + 8, 1);
      if (p) c.pools.add(p.id);
    }
    const fx = this.fx(c.owner);
    fx.spray(x, y, 10, { speed: 240, angle: ang, spread: 0.8, size: 3.8 });
    fx.sparks(c.x, c.y, 6, ang + Math.PI, 10);
    this.sfx(c.owner, 'slash', x, 1.3, 0.5);
    this.next(c);
  }

  /** After a cut: off a puddle (bloodsteel only), on to somebody new, or home. */
  private next(c: Chakram): void {
    if (c.blood && c.ricochets < RICOCHETS) {
      const p = this.puddlesOf(c.owner).filter((q) => !c.pools.has(q.id) && Math.hypot(q.x - c.x, q.y - c.y) < RICOCHET_R)
        .sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
      if (p) {
        c.ricochets++;
        c.pools.add(p.id);
        c.pool = p.id;
        c.state = 'puddle';
        this.steer(c, Math.atan2(p.y - c.y, p.x - c.x), CHAKRAM_SPEED * 1.2);
        return;
      }
    }
    const max = CHAKRAM_BOUNCES + (this.focus(c.owner, 'wrecker') ? WRECKER_BOUNCES : 0);
    const t = c.bounces < max ? this.nearest(c.owner, c.x, c.y, CHAKRAM_SEEK, c.hit) : null;
    if (t) { c.bounces++; this.seek(c, t); } else this.recall(c);
  }
  /** Off the blood: back at whoever it last cut. */
  private rebound(c: Chakram): void {
    const t = this.alive(c.last) ? c.last : this.nearest(c.owner, c.x, c.y, CHAKRAM_SEEK * 1.4);
    if (!t) { this.recall(c); return; }
    c.hit.delete(this.root(t));
    this.seek(c, t);
  }
  private seek(c: Chakram, t: Fighter): void {
    c.state = 'seek';
    c.target = t;
    this.steer(c, Math.atan2(t.y - c.y, t.x - c.x), CHAKRAM_SPEED * 1.1);
  }
  private recall(c: Chakram): void {
    const f = this.fighter(c.owner);
    c.state = 'back';
    this.steer(c, Math.atan2(f.y - c.y, f.x - c.x), CHAKRAM_SPEED);
  }

  /** R+: the sword meets a chakram on its way home. */
  private slice(c: Chakram): boolean {
    if (c.state !== 'back' || c.slices >= SLICES_MAX || !this.up(c.owner, 'r')) return false;
    c.slices++;
    c.power = Math.min(POWER_MAX, c.power * SLICE_POWER);
    c.born = this.now;
    c.bled.clear();
    c.pools.clear();
    const f = this.fighter(c.owner);
    const p = this.aimPoint(c.owner);
    const ang = Math.atan2(p.y - c.y, p.x - c.x);
    this.launch(c, Math.hypot(p.x - c.x, p.y - c.y) > 60 ? ang : this.aimAngle(c.owner));
    this.record(c.owner, 'parries');
    const fx = this.fx(c.owner);
    fx.flash(c.x, c.y, 16, 10, METAL.goldHi);
    fx.sparks(c.x, c.y, 12, ang, 10);
    this.sfx(c.owner, 'clang', f.x, 1 + c.slices * 0.15, 0.7);
    this.shake(c.owner, 70, 0.004);
    return true;
  }
  private sliceChakrams(owner: Owner): void {
    if (!this.simulates(owner)) return;
    const f = this.fighter(owner);
    for (const c of this.chakrams) if (c.owner === owner && Math.hypot(c.x - f.x, c.y - f.y) < SLICE_R) this.slice(c);
  }

  // ── F: Scrap Shield ────────────────────────────────────────────────────────

  doF(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    this.side(owner).shield = { start: this.now, until: this.now + SHIELD_MS, extra: 0, clot: 0, hold: this.up(owner, 'f') && owner === 'npc' && this.simulates(owner), nextDrip: 0, hitAt: -9999 };
    this.installHooks();
    this.avatars[owner]?.play('flex');
    this.fx(owner).ring(f.x, f.y, 60, 34, METAL.chrome, 260, 8, 4);
    this.sfx(owner, 'shield-up', f.x, 0.8, 0.7);
    this.sfx(owner, 'clang', f.x, 0.8, 0.5);
  }

  private tickShield(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const z = s.shield;
    if (!z) return;
    const f = this.fighter(owner);
    if (this.now >= z.until || !this.isMetal(owner) || !this.alive(f)) {
      s.shield = null;
      if (this.alive(f)) this.fx(owner).shards(f.x, f.y, 9, { speed: 230, size: 12, color: METAL.iron, depth: 8 });
      return;
    }
    if (!z.hold || !this.simulates(owner)) return;
    for (const p of this.puddlesOf(owner)) {
      if (z.extra >= CLOT_MS_MAX) break;
      if (Math.hypot(p.x - f.x, p.y - f.y) > CLOT_RANGE || !this.pull(p, f.x, f.y, CLOT_PULL * dt)) continue;
      this.drop(p);
      const add = Math.min(CLOT_MS[p.tier], CLOT_MS_MAX - z.extra);
      z.extra += add;
      z.until += add;
      z.clot = Math.min(1, z.clot + 0.2 * (p.tier + 1));
      this.fx(owner).ring(f.x, f.y, 26, 46, METAL.rose, 220, 8, 3);
      this.sfx(owner, 'splash', f.x, 1.3, 0.3);
      this.syncShield(owner);
    }
  }
  private syncShield(owner: Owner): void {
    const z = this.side(owner).shield;
    if (owner === 'player' && z) this.send(`mtl-sh:${Math.round(z.until - this.now)}:${z.clot.toFixed(2)}:${z.hold ? 1 : 0}`);
  }

  /** A hit on the shield. True: none of it gets through. */
  private onShieldHit(owner: Owner, amount: number): boolean {
    const z = this.side(owner).shield;
    if (!z || this.now >= z.until || amount <= 0) return false;
    if (this.now - z.hitAt > 70) this.sfx(owner, 'shield-block', this.fighter(owner).x, 1.2, 0.6);
    z.hitAt = this.now;
    if (z.clot > 0 && this.now >= z.nextDrip) {
      z.nextDrip = this.now + 200;
      this.pending.push(() => {
        const f = this.fighter(owner), a = Math.random() * TAU;
        this.spill(owner, f.x + Math.cos(a) * 44, f.y + Math.sin(a) * 44, amount >= 18 ? 1 : 0);
      });
    }
    return true;
  }

  // ── Q: Bloodsteel ──────────────────────────────────────────────────────────

  armored(owner: Owner): boolean { return this.isMetal(owner) && (this.fighter(owner)?.bloodHp ?? 0) > 0; }

  doQ(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    let blood = 0;
    // All of it: in a mirror match, theirs too.
    for (const p of this.puddles) {
      blood += this.worth(owner, p.tier);
      this.gathers.push({ owner, x: p.x, y: p.y, r: p.r, start: this.now + Math.random() * 160 });
    }
    this.puddles = [];
    this.sentPuddles = '-';
    this.avatars[owner]?.play('raise');
    this.sfx(owner, 'torment', f.x, 1.3, 0.5);
    this.sfx(owner, 'anvil', f.x, 0.8, 0.8);
    this.shake(owner, 260, 0.008);
    this.api.scene.time.delayedCall(GATHER_MS, () => {
      if (!this.alive(f) || !this.isMetal(owner)) return;
      this.fx(owner).flash(f.x, f.y, 34, 10, METAL.rose);
      this.fx(owner).ring(f.x, f.y, 18, 90, METAL.crimson, 420, 8, 6);
      this.fx(owner).shards(f.x, f.y, 10, { speed: 260, size: 14, color: METAL.crimson, depth: 9 });
    });
    if (!this.simulates(owner) || !this.owns(f)) return;
    const give = ARMOR_BASE + blood + (this.focus(owner, 'ironblood') ? IRON_BONUS : 0);
    f.bloodHp = Math.min(ARMOR_MAX, f.bloodHp + give);
    s.armorMax = Math.max(ARMOR_BASE, f.bloodHp);
    s.bled = 0;
    this.installHooks();
  }

  /** Blood health just lost to a hit. */
  private onBloodSpent(owner: Owner, spent: number): void {
    const s = this.side(owner);
    s.bled += spent;
    const every = this.focus(owner, 'ironblood') ? IRON_DROP : ARMOR_DROP;
    while (s.bled >= every) {
      s.bled -= every;
      this.pending.push(() => {
        const f = this.fighter(owner), a = Math.random() * TAU;
        this.spill(owner, f.x + Math.cos(a) * 30, f.y + Math.sin(a) * 30, 0);
        this.burst(owner, SHRAPNEL_N);
      });
    }
  }

  private burst(owner: Owner, n: number): void {
    const f = this.fighter(owner);
    if (!f?.active || !this.simulates(owner)) return;
    const seed = Math.random() * TAU;
    this.throwShrapnel(owner, f.x, f.y, n, seed);
    if (owner === 'player') this.send(`mtl-sp:${Math.round(f.x)}:${Math.round(f.y)}:${n}:${seed.toFixed(3)}`);
  }
  private throwShrapnel(owner: Owner, x: number, y: number, n: number, seed: number): void {
    const flip = owner === 'npc' && this.online;
    for (let i = 0; i < n; i++) {
      const a = seed + (i / n) * TAU;
      const ang = flip ? Math.PI - a : a;
      const p = new Projectile(this.api.scene, x + Math.cos(ang) * 22, y + Math.sin(ang) * 22, 'proj-metal-shard', SHRAPNEL_DMG, owner === 'player');
      this.api.projectiles.add(p);
      p.setTint(this.api.color(owner, 0xffffff)).setRotation(ang);
      p.launch(Math.cos(ang) * SHRAPNEL_SPEED, Math.sin(ang) * SHRAPNEL_SPEED);
      this.shrapnel.set(p, { owner, left: SHRAPNEL_RANGE });
    }
    this.fx(owner).ring(x, y, 14, 48, METAL.rose, 280, 7, 4);
    this.sfx(owner, 'crystal-shatter', x, 1.2, 0.4);
  }
  private tickShrapnel(dt: number): void {
    for (const [p, i] of this.shrapnel) {
      if (!p.active) { this.shrapnel.delete(p); continue; }
      i.left -= SHRAPNEL_SPEED * dt;
      if (i.left > 0) continue;
      p.setActive(false).setVisible(false);
      (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
      this.shrapnel.delete(p);
    }
  }

  /** The armour has just run out: it comes apart, and the bloodsteel sword goes with it. */
  private tickArmor(owner: Owner): void {
    const s = this.side(owner);
    const on = this.armored(owner);
    if (on) s.armorMax = Math.max(s.armorMax, this.fighter(owner).bloodHp);
    if (s.armored && !on && this.alive(this.fighter(owner)) && this.isMetal(owner)) {
      const f = this.fighter(owner);
      this.fx(owner).boom(f.x, f.y, 70, { color: METAL.crimson, shards: 14, spray: 14 });
      this.sfx(owner, 'shield-break', f.x, 0.8, 0.9);
      this.shake(owner, 200, 0.008);
      this.burst(owner, SHRAPNEL_N * 2);
      this.spill(owner, f.x, f.y + 10, 1);
      s.bled = 0;
    }
    if (!on) s.armorMax = ARMOR_BASE;
    s.armored = on;
  }

  // ── Mastery: the flail ─────────────────────────────────────────────────────

  private flailSpeed(l: Flail): number { return Math.hypot(l.vx, l.vy); }

  /** Something of his has struck the flail: `out` along `ang`, `round` across it. */
  private beatFlail(owner: Owner, ang: number, out: number, round: number, half: number): void {
    const l = this.side(owner).flail;
    if (!l || !this.simulates(owner)) return;
    const f = this.fighter(owner);
    const d = Math.hypot(l.x - f.x, l.y - f.y);
    if (d > 125 || (d > 40 && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(l.y - f.y, l.x - f.x) - ang)) > half)) return;
    l.vx = l.vx * 0.4 + Math.cos(ang) * out - Math.sin(ang) * round;
    l.vy = l.vy * 0.4 + Math.sin(ang) * out + Math.cos(ang) * round;
    l.sentAt = 0;
    this.fx(owner).sparks(l.x, l.y, 9, Math.atan2(l.vy, l.vx), 10);
    this.sfx(owner, 'clang', l.x, 0.9, 0.5);
    this.sfx(owner, 'flail-swing', l.x, 1, 0.5);
  }

  /**
   * A heavy head on a loose chain. Slack, it just slides; past the chain's length only the part of
   * its speed that runs away from the hand is taken off it, so a throw turns into a swing.
   */
  private tickFlail(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.mastered(owner) || !this.alive(f)) { s.flail = null; return; }
    const l = s.flail ??= { x: f.x - 44, y: f.y + 14, vx: 0, vy: 0, spin: 0, hx: f.x, hy: f.y, hits: new Map(), sentAt: 0 };
    // Blinked away: the head comes too.
    if (Math.hypot(f.x - l.hx, f.y - l.hy) > 90) { l.x += f.x - l.hx; l.y += f.y - l.hy; l.hx = f.x; l.hy = f.y; }
    const steps = 3, h = dt / steps;
    const hvx = dt > 0 ? (f.x - l.hx) / dt : 0, hvy = dt > 0 ? (f.y - l.hy) / dt : 0;
    for (let i = 0; i < steps; i++) {
      const v = this.flailSpeed(l);
      const drag = Math.exp(-(v < 130 ? 2.6 : 0.75) * h);
      l.vx *= drag; l.vy *= drag;
      let nx = l.x - f.x, ny = l.y - f.y;
      let d = Math.hypot(nx, ny) || 1;
      nx /= d; ny /= d;
      if (d > FLAIL_REST) { const pull = (d - FLAIL_REST) * 5 * h; l.vx -= nx * pull; l.vy -= ny * pull; }
      l.x += l.vx * h; l.y += l.vy * h;
      nx = l.x - f.x; ny = l.y - f.y; d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d;
      const len = FLAIL_CHAIN + Math.min(FLAIL_PAYOUT, v * 0.09);
      if (d > len) {
        l.x = f.x + nx * len; l.y = f.y + ny * len;
        const away = (l.vx - hvx) * nx + (l.vy - hvy) * ny;
        if (away > 0) { l.vx -= nx * away * 1.2; l.vy -= ny * away * 1.2; }
      }
      const b = this.api.bounds;
      if (l.x < b.left + FLAIL_R || l.x > b.right - FLAIL_R) l.vx *= -0.65;
      if (l.y < b.top + FLAIL_R || l.y > b.bottom - FLAIL_R) l.vy *= -0.65;
      const p = this.clamp(l.x, l.y, FLAIL_R);
      l.x = p.x; l.y = p.y;
    }
    const v = this.flailSpeed(l);
    if (v > FLAIL_VMAX) { l.vx *= FLAIL_VMAX / v; l.vy *= FLAIL_VMAX / v; }
    l.hx = f.x; l.hy = f.y;
    l.spin += dt * (0.4 + v * 0.02);
    if (!this.simulates(owner)) return;

    if (v > FLAIL_VHIT) {
      for (const t of this.targetsOf(owner)) {
        const body = this.root(t);
        if (Math.hypot(t.x - l.x, t.y - l.y) > FLAIL_R + 4 + this.bodyR(t) || this.now < (l.hits.get(body) ?? 0)) continue;
        l.hits.set(body, this.now + FLAIL_HIT_CD);
        const k = Phaser.Math.Clamp((v - FLAIL_VHIT) / (1000 - FLAIL_VHIT), 0, 1);
        const ang = Math.atan2(l.vy, l.vx), x = t.x, y = t.y;
        this.hurt(owner, t, (FLAIL_DMG_LO + (FLAIL_DMG_HI - FLAIL_DMG_LO) * k) * (this.armored(owner) ? FLAIL_BLOOD : 1), l.x, l.y);
        if (k > 0.4) this.knock(owner, body, ang, 250 + 350 * k);
        // It glances off them and keeps some of its way.
        const nx = l.x - x, ny = l.y - y, d = Math.hypot(nx, ny) || 1;
        const into = (l.vx * nx + l.vy * ny) / d;
        if (into < 0) { l.vx -= (nx / d) * into * 1.5; l.vy -= (ny / d) * into * 1.5; }
        l.vx *= 0.7; l.vy *= 0.7;
        l.sentAt = 0;
        this.fx(owner).sparks(l.x, l.y, 5 + Math.round(k * 8), ang, 10);
        this.fx(owner).spray(x, y, 4 + Math.round(k * 10), { speed: 200 + 160 * k, angle: ang, spread: 0.8, size: 3.6 });
        this.sfx(owner, k > 0.5 ? 'hit-heavy' : 'hit-medium', x, 0.8, 0.5 + 0.4 * k);
        if (k > 0.5) this.shake(owner, 120, 0.004 + 0.005 * k);
        break;
      }
    }
    if (this.armored(owner)) {
      for (const p of this.puddlesOf(owner)) {
        if (Math.hypot(p.x - l.x, p.y - l.y) > PUDDLE_R[p.tier] + FLAIL_R) continue;
        this.drop(p);
        if (this.owns(f)) f.bloodHp = Math.min(ARMOR_MAX, f.bloodHp + this.worth(owner, p.tier));
        this.fx(owner).ring(l.x, l.y, 10, 30, METAL.rose, 220, 8, 3);
        this.sfx(owner, 'splash', l.x, 1.2, 0.3);
      }
    }
    if (owner === 'player' && this.online && v > 25 && this.now - l.sentAt > FLAIL_SYNC_MS) {
      l.sentAt = this.now;
      this.send(`mtl-fl:${Math.round(l.x)}:${Math.round(l.y)}:${Math.round(l.vx)}:${Math.round(l.vy)}`);
    }
  }

  /** The flail bats a chakram on: at an enemy if it can, harder the faster the head is going. */
  private flailMeets(c: Chakram): boolean {
    const l = this.side(c.owner).flail;
    if (!l || c.flails >= FLAIL_BOUNCES || this.now < c.flailAt) return false;
    const v = this.flailSpeed(l);
    if (v < 140 || Math.hypot(l.x - c.x, l.y - c.y) > FLAIL_R + CHAKRAM_R + 6) return false;
    c.flails++;
    c.flailAt = this.now + 400;
    c.power = Math.min(POWER_MAX, c.power * (1 + Math.min(1, v / 900) * 0.8));
    c.blood ||= this.armored(c.owner);
    c.born = this.now;
    c.bled.clear();
    c.pools.clear();
    const t = this.nearest(c.owner, c.x, c.y, 520);
    this.launch(c, t ? Math.atan2(t.y - c.y, t.x - c.x) : Math.atan2(l.vy, l.vx));
    l.vx *= 0.8; l.vy *= 0.8;
    const fx = this.fx(c.owner);
    fx.flash(c.x, c.y, 20, 10, c.blood ? METAL.rose : METAL.goldHi);
    fx.sparks(c.x, c.y, 14, Math.atan2(c.vy, c.vx), 10, c.blood ? METAL.blush : METAL.goldHi);
    this.sfx(c.owner, 'anvil', c.x, 1.3, 0.7);
    this.shake(c.owner, 90, 0.005);
    return true;
  }

  // ── Mastery: Blood Letter ──────────────────────────────────────────────────

  private spearReady(owner: Owner): boolean {
    return this.now >= this.side(owner).spearReadyAt && !this.side(owner).spear && this.alive(this.fighter(owner));
  }

  doSpear(owner: Owner, ang: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    s.spearReadyAt = this.now + SPEAR_CD;
    s.spear = { start: this.now, ang, len: 0, stuckAt: 0, backAt: 0, nextTick: 0, nextDrip: 0, hit: new Set(), pushed: false };
    this.sfx(owner, 'spear-throw', f.x, 1.2, 0.7);
    if (owner === 'player') this.send(`mtl-bl:${(Math.PI - ang).toFixed(3)}`);
  }

  private tickSpear(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const z = s.spear;
    if (!z) return;
    const f = this.fighter(owner);
    if (!this.mastered(owner) || !this.alive(f)) { s.spear = null; return; }
    if (z.backAt) {
      z.len = SPEAR_LEN * Math.max(0, 1 - (this.now - z.backAt) / SPEAR_BACK);
      if (z.len <= 0) s.spear = null;
      return;
    }
    z.len = SPEAR_LEN * Math.min(1, (this.now - z.start) / SPEAR_THRUST);
    if (z.stuckAt) z.ang = Phaser.Math.Angle.RotateTo(z.ang, this.aimAngle(owner), SPEAR_TURN * dt);
    const l = s.flail;
    if (l && !z.pushed && this.offLine(f.x, f.y, z.ang, z.len, l) < FLAIL_R + 12) { z.pushed = true; this.beatFlail(owner, z.ang, 1100, 0, 1.6); }

    if (this.simulates(owner)) {
      const on = this.targetsOf(owner).filter((t) => this.offLine(f.x, f.y, z.ang, z.len, t) < this.bodyR(t) + 9);
      const tick = z.stuckAt > 0 && this.now >= z.nextTick;
      const drip = z.stuckAt > 0 && this.now >= z.nextDrip;
      for (const t of on) {
        const body = this.root(t);
        const x = t.x, y = t.y;
        if (!z.hit.has(body)) {
          z.hit.add(body);
          if (!z.stuckAt) {
            z.stuckAt = this.now;
            z.nextTick = this.now + SPEAR_TICK;
            z.nextDrip = this.now + SPEAR_DRIP;
            if (owner === 'player') this.send('mtl-bs');
          }
          this.hurt(owner, t, SPEAR_DMG, f.x, f.y);
          this.spill(owner, x, y + 8, 1);
          this.bleed(owner, body, BLEED_MS, 0);
          this.fx(owner).spray(x, y, 14, { speed: 260, angle: z.ang, spread: 0.7, size: 4 });
          this.sfx(owner, 'stab', x, 0.8, 0.9);
          this.shake(owner, 110, 0.005);
          continue;
        }
        if (tick) {
          this.hurt(owner, t, SPEAR_TICK_DMG, f.x, f.y, { dot: true });
          this.fx(owner).spray(x, y, 3, { speed: 150, angle: z.ang + Math.PI, spread: 0.8, size: 3 });
        }
        if (drip) this.spill(owner, x, y + 10, 0);
      }
      if (tick) z.nextTick += SPEAR_TICK;
      if (drip) z.nextDrip += SPEAR_DRIP;
    }
    if (z.stuckAt ? this.now - z.stuckAt >= SPEAR_MS : this.now - z.start >= SPEAR_THRUST + 90) z.backAt = this.now;
  }

  // ── Bleeding ───────────────────────────────────────────────────────────────

  private bleed(by: Owner, t: Fighter, ms: number, dmg: number): void {
    if (!this.simulates(by) || !this.alive(t)) return;
    const until = this.now + ms * t.statusDurMult;
    const b = this.bleeds.get(t);
    if (b) { b.until = Math.max(b.until, until); b.dmg = Math.max(b.dmg, dmg); }
    else this.bleeds.set(t, { by, until, dmg, nextDrip: this.now + BLEED_DRIP, nextTick: this.now + 1000 });
    if (by === 'player' && t === this.api.npc && !(b && b.until - this.now > ms - 500)) this.send(`mtl-bd:${Math.round(until - this.now)}`);
  }
  private tickBleeds(): void {
    for (const [t, b] of this.bleeds) {
      if (!this.alive(t) || this.now >= b.until) { this.bleeds.delete(t); continue; }
      if (Math.random() < 0.05) this.fx(b.by).drip(t.x, t.y, 3, METAL.crimson);
      if (this.now >= b.nextDrip) { b.nextDrip += BLEED_DRIP; this.spill(b.by, t.x, t.y + 10, 0); }
      if (this.now >= b.nextTick) { b.nextTick += 1000; if (b.dmg > 0) this.hurt(b.by, t, b.dmg, t.x, t.y, { dot: true }); }
    }
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  /** The fighter-side hooks: the scrap shield's absorber and the blood health's report. */
  private installHooks(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!f) continue;
      const mine = this.isMetal(owner) && this.owns(f);
      const absorber = this.absorbers.get(f);
      const want = mine && !!this.side(owner).shield;
      if (want && !absorber) {
        const fn = (n: number): boolean => this.onShieldHit(owner, n);
        this.absorbers.set(f, fn);
        f.relicAbsorbers.unshift(fn);
      } else if (!want && absorber) this.unhook(f);
      const hook = this.bloodHooks.get(f);
      if (mine && !hook) {
        const fn = (n: number): void => this.onBloodSpent(owner, n);
        this.bloodHooks.set(f, fn);
        f.onBloodHpAbsorb = fn;
      } else if (!mine && hook && this.owns(f)) {
        this.bloodHooks.delete(f);
        if (f.onBloodHpAbsorb === hook) f.onBloodHpAbsorb = null;
        f.bloodHp = 0;
      }
    }
  }
  private unhook(f: Fighter): void {
    const fn = this.absorbers.get(f);
    f.relicAbsorbers = f.relicAbsorbers.filter((q) => q !== fn);
    this.absorbers.delete(f);
  }

  reset(): void {
    for (const f of [...this.absorbers.keys()]) this.unhook(f);
    for (const [f, fn] of this.bloodHooks) { if (f.onBloodHpAbsorb === fn) f.onBloodHpAbsorb = null; f.bloodHp = 0; }
    this.bloodHooks.clear();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.puddles = [];
    this.chakrams = [];
    this.shrapnel.clear();
    this.bleeds.clear();
    this.gathers = [];
    this.shoves.clear();
    this.pending = [];
    this.fxs = {};
    this.sentPuddles = '';
    this.sentAt = 0;
    for (const o of BOTH) { this.avatars[o]?.destroy(); this.avatars[o] = null; }
    this.destroyLayers();
  }
  private destroyLayers(): void {
    this.groundGfx?.destroy(); this.airGfx?.destroy();
    this.groundGfx = this.airGfx = null;
  }

  private idle(): boolean {
    return !this.isMetal('player') && !this.isMetal('npc') && !this.avatars.player && !this.avatars.npc && !this.bloodHooks.size && !this.absorbers.size
      && !(this.puddles.length || this.chakrams.length || this.shrapnel.size || this.bleeds.size || this.gathers.length || this.shoves.size);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) { if (this.groundGfx) this.destroyLayers(); return; }
    const dt = Math.min(0.05, delta / 1000);
    this.groundGfx ??= this.api.scene.add.graphics().setDepth(2);
    this.airGfx ??= this.api.scene.add.graphics().setDepth(8.4);
    this.installHooks();
    for (const fn of this.pending.splice(0)) fn();
    for (const o of BOTH) {
      // Playing something else now (a Mirror, a Splice): his floor goes with him.
      if (!this.isMetal(o)) {
        this.puddles = this.puddles.filter((p) => p.owner !== o);
        if (this.sides[o].swing || this.sides[o].siphon || this.sides[o].flail) this.sides[o] = makeSide();
        continue;
      }
      this.tickCombo(o);
      this.tickStab(o, dt);
      this.tickSiphon(o, dt);
      this.tickShield(o, dt);
      this.tickFlail(o, dt);
      this.tickSpear(o, dt);
      this.tickArmor(o);
      const w = this.side(o).swing;
      if (w && this.now - w.start >= w.ms) this.side(o).swing = null;
    }
    this.npcSlicePlan();
    this.tickChakrams(dt);
    this.tickShrapnel(dt);
    this.tickBleeds();
    this.tickPuddles(dt);
    this.tickShoves(dt);
    this.gathers = this.gathers.filter((g) => this.now - g.start < GATHER_MS);
    this.syncPuddles();
    this.statusTray();
    this.draw();
    this.updateAvatars(delta);
  }

  private statusTray(): void {
    const s = this.side('player');
    const set = this.api.setStatusIndicator;
    const z = this.isMetal('player') ? s.shield : null;
    set('metal-scrap', z ? {
      name: 'Scrap Shield', emoji: '🛡️', color: METAL.steel, until: z.until,
      description: z.clot > 0 ? 'Every hit is blocked, and spills a blood puddle.' : 'Every hit is blocked.',
    } : null);
    const b = this.api.player ? this.bleeds.get(this.api.player) : undefined;
    set('metal-bleed', b ? {
      name: 'Bleeding', emoji: '🩸', color: METAL.crimson, until: b.until,
      description: 'You leave a blood puddle every few seconds, for the knight to use.',
    } : null);
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      if (!this.isMetal(owner)) { this.avatars[owner]?.destroy(); this.avatars[owner] = null; continue; }
      const av = this.avatars[owner] ??= makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new MetalAvatar(this.api.scene, this.col(owner), owner);
      const f = this.fighter(owner);
      const s = this.side(owner);
      const on = this.armored(owner);
      if (av instanceof MetalAvatar) {
        av.armor = on ? Math.max(0.05, f.bloodHp / s.armorMax) : 0;
        av.bloodSword = this.borne(owner);
        av.swordInHand = !s.swing;
      }
      const ang = this.aimAngle(owner);
      av.setFacing(ang);
      av.setMastered(this.mastered(owner));
      if (s.swing) av.setHold(null);
      else if (s.spear) av.setHold('reach', s.spear.ang);
      else if (s.siphon) av.setHold('reach', ang);
      else if (s.shield?.hold) av.setHold('brace', ang);
      else av.setHold(null);
      av.update(delta, f?.x ?? 0, f?.y ?? 0, this.alive(f) && !f.forceInvisible ? f.alpha : 0);
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx, ag = this.airGfx;
    if (!gg || !ag) return;
    gg.clear(); ag.clear();
    const now = this.now, t = now / 1000;
    for (const p of [...this.puddles].sort((a, b) => a.tier - b.tier)) {
      const pulled = now - p.pullAt < 80;
      MetalFx.drawPuddle(gg, this.col(p.owner), p.x, p.y, pulled ? p.r * 0.7 : p.r, p.seed, t, pulled, p.dir);
    }
    for (const g of this.gathers) {
      const f = this.fighter(g.owner);
      const u = Phaser.Math.Clamp((now - g.start) / (GATHER_MS - 60), 0, 1), k = u * u;
      // Up off the floor and in, on a curve.
      const x = g.x + (f.x - g.x) * k, y = g.y + (f.y - g.y) * k - Math.sin(u * Math.PI) * 46;
      const a = Math.atan2(f.y - g.y, f.x - g.x);
      for (let i = 3; i > 0; i--) bloodDrop(ag, this.col(g.owner), x - Math.cos(a) * i * 10 * u, y - Math.sin(a) * i * 10 * u, a, g.r * 0.4 * (1 - i * 0.2), METAL.gore, 0.8);
      bloodDrop(ag, this.col(g.owner), x, y, a, g.r * 0.45 * (1 - k * 0.5), METAL.crimson, 1);
    }
    for (const [p, i] of this.shrapnel) {
      if (p.active) MetalFx.drawShardBolt(ag, this.col(i.owner), p.x, p.y, p.rotation, 17, METAL.crimson, t);
    }
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!this.isMetal(owner) || !this.alive(f) || f.forceInvisible) continue;
      const s = this.side(owner);
      const col = this.col(owner);
      const red = this.armored(owner);
      const l = s.flail;
      if (l) {
        const v = this.flailSpeed(l);
        const d = Math.hypot(l.x - f.x, l.y - f.y);
        const heat = Phaser.Math.Clamp((v - 300) / 700, 0, 1);
        chainRun(ag, col, f.x, f.y + 8, l.x, l.y, Math.min(26, Math.sqrt(Math.max(0, FLAIL_CHAIN ** 2 - d * d)) * 0.26), red ? METAL.blood : METAL.iron, 0.95, 0.85);
        for (let k = 3; k > 0 && v > 260; k--) {
          ag.fillStyle(col(red ? METAL.crimson : heat > 0.5 ? METAL.ember : METAL.chrome), 0.1 * (4 - k));
          ag.fillCircle(l.x - l.vx * k * 0.018, l.y - l.vy * k * 0.018, FLAIL_R * 1.2);
        }
        flailHead(ag, col, l.x, l.y, l.spin, FLAIL_R, red ? METAL.gore : METAL.iron, red ? METAL.rose : METAL.steel, heat, 1, 9);
      }
      if (s.siphon) {
        const o = this.orbAt(owner);
        const a = Math.min(1, (s.siphon.until - now) / 200);
        drawSiphon(ag, col, o.x, o.y, o.ang, SIPHON_HALF, SIPHON_RANGE, t, Math.min(1, s.siphon.eaten / 40), a);
        if (this.up(owner, 'e')) {
          for (const e of this.targetsOf(owner)) {
            if (!this.inCone(o, e.x, e.y, DRAIN_RANGE, this.bodyR(e))) continue;
            const q = Math.atan2(o.y - e.y, o.x - e.x), len = Math.hypot(o.x - e.x, o.y - e.y);
            for (let i = 0; i < 9; i++) {
              const u = (t * 1.6 + i / 9) % 1, w = Math.sin(u * 9 + t * 6) * 9 * (1 - u);
              bloodDrop(ag, col, e.x + Math.cos(q) * len * u - Math.sin(q) * w, e.y + Math.sin(q) * len * u + Math.cos(q) * w, q, 3.4, METAL.rose, a);
            }
          }
        }
      }
      if (s.spear) {
        const z = s.spear;
        drawSpear(ag, col, f.x + Math.cos(z.ang) * 12, f.y + Math.sin(z.ang) * 12, z.ang, Math.max(20, z.len - 12), t, z.stuckAt > 0);
      }
      if (s.swing) {
        const w = s.swing, u = Math.min(1, (now - w.start) / w.ms), blood = this.borne(owner);
        if (w.kind === 'stab') drawStab(ag, col, f.x, f.y, w.ang, w.reach, u, blood);
        else drawSwing(ag, col, f.x, f.y, w.ang, w.reach, u, { dir: w.dir, blood });
      }
      if (s.shield) {
        const z = s.shield;
        const grow = Math.min(1, (now - z.start) / 140) * Math.min(1, 0.6 + (z.until - now) / 400);
        drawScrapShield(ag, col, f.x, f.y, t, grow, z.clot, Phaser.Math.Clamp(1 - (now - z.hitAt) / 180, 0, 1));
      }
    }
    for (const c of this.chakrams) drawChakram(ag, this.col(c.owner), c.x, c.y, CHAKRAM_R, t * 22, Math.atan2(c.vy, c.vx), c.power, c.blood);
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isMetal('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const s = this.side('player');
    const { eKey, rKey, fKey, qKey } = this.api;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const denied = (): void => Sfx.play('ui-denied', { volume: 0.3 });
    const spear = this.hasSpear('player');

    if (pointer.leftButtonDown() && !s.combo && this.now >= s.comboReadyAt) p.castAbility(METAL_ID.click, ctx());
    if (just(eKey) && !p.castAbility(METAL_ID.e, ctx())) denied();
    if (just(rKey) && !p.castAbility(METAL_ID.r, ctx())) denied();
    if (just(fKey) && !p.castAbility(METAL_ID.f, ctx())) denied();
    if (just(qKey) && !p.castAbility(METAL_ID.q, ctx())) denied();
    if (spear && just(this.api.masteryKey)) {
      if (this.spearReady('player') && Date.now() >= p.disarmedUntil) this.doSpear('player', Math.atan2(mouseY - p.y, mouseX - p.x));
      else denied();
    }
    if (s.shield) {
      const hold = fKey.isDown && this.up('player', 'f');
      if (hold !== s.shield.hold) { s.shield.hold = hold; this.syncShield('player'); }
    }
  }

  private speedMult(owner: Owner): number {
    if (!this.isMetal(owner)) return 1;
    const s = this.side(owner);
    return s.siphon || s.spear ? SIPHON_WALK : 1;
  }
  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  playerVelocity(speed: number): { vx: number; vy: number } | null {
    const p = this.api.player;
    if (!this.alive(p)) return null;
    const sh = this.shoves.get(p);
    if (sh) return { vx: sh.vx, vy: sh.vy };
    const d = this.isMetal('player') ? this.side('player').stab : null;
    if (!d || speed <= 0) return null;
    return { vx: Math.cos(d.ang) * STAB_SPEED, vy: Math.sin(d.ang) * STAB_SPEED };
  }
  isPlayerControlLost(): boolean { return !!this.api.player && this.shoves.has(this.api.player); }
  locksNpc(): boolean {
    const n = this.api.npc;
    return !!n && this.owns(n) && (this.shoves.has(n) || (this.isMetal('npc') && !!this.side('npc').stab));
  }

  cancelCharges(f: Fighter): string[] {
    const out: string[] = [];
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f || !this.isMetal(owner)) continue;
      const s = this.side(owner);
      if (s.combo) { s.combo = null; out.push('Combo'); }
      if (s.siphon) { s.siphon = null; out.push('Blood Siphon'); }
      if (s.spear && !s.spear.backAt) { s.spear.backAt = this.now; out.push('Blood Letter'); }
    }
    return out;
  }

  /** Memory's Rebirth: the struck side loses part of what it has built up. Returns a label, or null. */
  rebirthDrain(owner: Owner): string | null {
    const mine = this.puddlesOf(owner);
    const take = Math.ceil(mine.length * 0.4);
    if (take <= 0) return null;
    for (const p of mine.slice(0, take)) this.drop(p);
    return `−${take} PUDDLES`;
  }

  getBarRatio(abilityId: string): number | null {
    if (!this.isMetal('player')) return null;
    const s = this.side('player');
    if (abilityId === BLOOD_LETTER_ID) return Phaser.Math.Clamp(1 - (s.spearReadyAt - this.now) / SPEAR_CD, 0, 1);
    if (abilityId === METAL_ID.click && this.now < s.comboReadyAt) return 1 - (s.comboReadyAt - this.now) / COMBO_CD;
    if (abilityId === METAL_ID.f && s.shield) return Phaser.Math.Clamp((s.shield.until - this.now) / SHIELD_MS, 0, 1);
    return null;
  }

  /** Online pseudo-casts, all `mtl-`. They describe the sender's Metal (our npc) or our own body. */
  replayNet(id: string): boolean {
    if (!id.startsWith('mtl-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const s = this.side('npc');
    const me = this.api.player;
    switch (head) {
      case 'mtl-pd': this.readPuddles(rest.join(':')); break;
      case 'mtl-ck': {
        let c = this.chakrams.find((q) => q.owner === 'npc' && q.id === -n(0));
        if (!c) {
          c = { id: -n(0), owner: 'npc', x: 0, y: 0, vx: 0, vy: 0, state: 'out', target: null, pool: 0, last: null, hit: new Set(), bled: new Set(), pools: new Set(),
            left: 0, power: 1, blood: false, bounces: 0, slices: 0, flails: 0, ricochets: 0, flailAt: 0, born: this.now };
          this.chakrams.push(c);
        }
        c.x = this.mx(n(1)); c.y = n(2); c.vx = -n(3); c.vy = n(4);
        c.state = (['out', 'seek', 'puddle', 'back'] as const).find((q) => q === rest[5]) ?? 'out';
        c.power = Phaser.Math.Clamp(n(6), 1, POWER_MAX); c.blood = rest[7] === '1'; c.born = this.now;
        break;
      }
      case 'mtl-cx': this.chakrams = this.chakrams.filter((q) => q.owner !== 'npc' || q.id !== -n(0)); break;
      case 'mtl-sw': if (n(0) < 2) this.slash('npc', n(1), n(0) ? 1 : -1, 0, 0, SWING_MS * 0.85); else this.stab('npc', n(1)); break;
      case 'mtl-sh': if (s.shield) { s.shield.until = this.now + Phaser.Math.Clamp(n(0), 0, SHIELD_MS + CLOT_MS_MAX); s.shield.clot = n(1); s.shield.hold = rest[2] === '1'; } break;
      case 'mtl-sp': this.throwShrapnel('npc', this.mx(n(0)), n(1), Phaser.Math.Clamp(n(2), 0, 16), n(3)); break;
      case 'mtl-fl': if (s.flail) { const l = s.flail; l.x += (this.mx(n(0)) - l.x) * 0.7; l.y += (n(1) - l.y) * 0.7; l.vx = -n(2); l.vy = n(3); } break;
      case 'mtl-bl': this.doSpear('npc', n(0)); break;
      case 'mtl-bs': if (s.spear) s.spear.stuckAt = this.now; break;
      case 'mtl-bd': this.bleeds.set(me, { by: 'npc', until: this.now + Phaser.Math.Clamp(n(0), 0, BLEED_MS * 3), nextDrip: Infinity, nextTick: Infinity, dmg: 0 }); break;
      case 'mtl-kb': if (this.alive(me)) this.knock('npc', me, n(0), Math.min(900, n(1)), true); break;
      case 'mtl-ss': if (this.alive(me)) this.strikeFx('npc', me.x, me.y, this.aimAngle('npc')); break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every check kit-side:
  //   Slash → Slice Bounce: it swings at its own chakram as it comes home (`npcSliceReady`), throws it when the
  //     sword will be ready for that, and saves the swing for it.
  //   Blood on the floor → Siphon: hurt, it turns the cone on the richest line of puddles (`npcSiphonAim`);
  //     with Sanguine Strike it wants the enemy in the cone and takes the puddles as they come.
  //   Blood on the floor → Bloodsteel: it waits for a floor worth drinking, unless it is dying.
  //   Shield → Blood Clot: it raises the shield into fire, and always keeps drinking while it is up.
  //   Flail: it swings when the head is in front of the blade, and spears it at an enemy out of reach.

  private npcSliceReady(reach = SLICE_R, anyWay = false): boolean {
    const f = this.fighter('npc');
    return this.up('npc', 'r') && this.chakrams.some((c) => c.owner === 'npc' && (anyWay || c.state === 'back') && c.slices < SLICES_MAX && Math.hypot(c.x - f.x, c.y - f.y) < reach);
  }
  /**
   * The swing itself. The bot decides a few times a second and a chakram crosses the sword's reach
   * in a tenth of one, so the decision is made early (`sliceBy`) and carried out here.
   */
  private npcSlicePlan(): void {
    const s = this.side('npc');
    if (this.now >= s.sliceBy || !this.isMetal('npc') || !this.simulates('npc') || s.combo || this.now < s.comboReadyAt || !this.npcSliceReady()) return;
    const f = this.fighter('npc');
    const p = this.aimPoint('npc');
    if (!this.alive(f) || this.locksNpc() || Date.now() < f.stunnedUntil || this.now < f.frozenUntil) return;
    if (f.castAbility(METAL_ID.click, this.api.buildNpcContext(p.x, p.y))) s.sliceBy = 0;
  }
  /** The direction whose cone holds the most blood, and how much that is. */
  private npcSiphonAim(): { x: number; y: number; blood: number } | null {
    const f = this.fighter('npc');
    const mine = this.puddlesOf('npc');
    let best: { x: number; y: number; blood: number } | null = null;
    for (const p of mine) {
      const ang = Math.atan2(p.y - f.y, p.x - f.x);
      const o = { x: f.x + Math.cos(ang) * 36, y: f.y + Math.sin(ang) * 36, ang };
      let blood = 0;
      for (const q of mine) if (this.inCone(o, q.x, q.y, SIPHON_RANGE)) blood += this.worth('npc', q.tier);
      if (!best || blood > best.blood) best = { x: f.x + Math.cos(ang) * 150, y: f.y + Math.sin(ang) * 150, blood };
    }
    return best;
  }
  private npcFloor(): number { return this.puddles.reduce((n, p) => n + this.worth('npc', p.tier), 0); }
  private npcIncoming(max: number): boolean {
    const f = this.fighter('npc');
    return (this.api.projectiles.getChildren() as Projectile[]).some((p) => {
      if (!p.active || !p.isFromPlayer || p.isHeal) return false;
      const v = (p.body as Phaser.Physics.Arcade.Body | null)?.velocity;
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      return !!v && d < max && (f.x - p.x) * v.x + (f.y - p.y) * v.y > 0.85 * d * Math.hypot(v.x, v.y);
    });
  }

  bot(b: KitBot): string | null {
    const s = this.side('npc');
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const spear = this.hasSpear('npc');
    // One that will soon be home is worth keeping the sword up for.
    const waiting = !this.npcSliceReady() && this.npcSliceReady(330, true);
    const slash = (): string | null => (!waiting && !s.combo && this.now >= s.comboReadyAt ? cast(METAL_ID.click) : null);

    if (this.npcSliceReady()) { const c = slash(); if (c) return c; }
    if (waiting && s.comboReadyAt - this.now < 400) s.sliceBy = this.now + 900;
    if (!b.skipSpecials) {
      const floor = this.npcFloor();
      if (!this.armored('npc') && (floor >= 40 || b.hpRatio < 0.4 || (this.focus('npc', 'ironblood') && floor >= 16))) {
        const c = cast(METAL_ID.q); if (c) return c;
      }
      if (!s.shield && (this.npcIncoming(120) || (b.dist < 100 && b.hpRatio < 0.5))) {
        const c = cast(METAL_ID.f); if (c) return c;
      }
      if (spear && this.spearReady('npc') && Date.now() >= b.self.disarmedUntil && b.dist < SPEAR_LEN - 15) {
        this.doSpear('npc', Math.atan2(b.aimY - b.self.y, b.aimX - b.self.x));
        return BLOOD_LETTER_ID;
      }
      if (!s.siphon) {
        const a = this.npcSiphonAim();
        if (a && b.hpRatio < 0.8 && a.blood >= Math.min(16, (1 - b.hpRatio) * b.self.maxHp)) { const c = cast(METAL_ID.e, a.x, a.y); if (c) return c; }
        if (this.up('npc', 'e') && b.dist < DRAIN_RANGE - 60) { const c = cast(METAL_ID.e, b.target.x, b.target.y); if (c) return c; }
      }
      // With Slice Bounce, only thrown when the sword will be ready for it coming back.
      const inTime = !this.up('npc', 'r') || s.comboReadyAt - this.now < (b.dist * 2 / CHAKRAM_SPEED) * 1000;
      if (inTime && b.dist < CHAKRAM_RANGE - 40) { const c = cast(METAL_ID.r); if (c) return c; }
    }
    // Pointed at the enemy rather than at puddles, the cone follows them.
    if (s.siphon && s.aim && s.siphon.drained.size) s.aim = { x: b.target.x, y: b.target.y };
    b.moveToward(b.target.x, b.target.y, 62);
    const reach = this.up('npc', 'click') ? SLASH_R + 40 : SLASH_R;
    if (b.dist <= reach) return slash();
    const l = s.flail;
    if (l && b.dist < 190 && this.flailSpeed(l) < 250) {
      const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(l.y - b.self.y, l.x - b.self.x) - Math.atan2(b.aimY - b.self.y, b.aimX - b.self.x)));
      if (off < 2) return slash();
    }
    return null;
  }
}
