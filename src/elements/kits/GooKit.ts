import Phaser from 'phaser';
import { Fighter, DamageOpts, splashOf } from '../../entities/Fighter';
import { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  GOO, GooAvatar, GooColorFn, KIND_COLORS, MUT_COLOR, SlimeKind, SlimeMut, StripSlot,
  drawCaught, drawMark, drawPips, drawPuddle, drawRainShadow, drawRainSky, drawShieldDome, drawSlam, drawSlime,
  drawSpit, drawSplat, drawStrip, drawTreat, stripRects,
} from './GooVisuals';

const BOTH: Owner[] = ['player', 'npc'];
const KINDS: SlimeKind[] = ['slammy', 'sticky', 'stocky'];
const MUTS: SlimeMut[] = ['frosty', 'fiery', 'friendly', 'furious'];

export const GOO_ELEMENT_ID = 'goo';
export const GOO_ID = {
  launch: 'goo-launch',
  snack: 'goo-snack',
  shield: 'goo-shield',
  slide: 'goo-slide',
  rain: 'goo-rain',
};

// ── Slimes (Click) ───────────────────────────────────────────────────────────
const LAUNCH_RANGE = 520;
const OUT_SPEED = 560;
const BACK_SPEED = 470;
const SIT_MS = 3000;
/** A slime has arrived when it is this close to its spot (or to a marked target's body). */
const ARRIVE_PX = 10;
const HOME_PX = 20;
/** A flying slime bonks each enemy it passes through once per trip. */
const BONK_DMG = 5;
const BONK_PAD = 12;
const STICKY_BONK_SLOW = 0.3;
const STICKY_BONK_MS = 1500;
const SLAM_WINDUP_MS = 220;
const SLAM_R = 70;
const SLAM_DMG = 24;
/** Frosty Slammy: a slowed enemy under the hammer shatters the slow for this much more. */
const FROST_DETONATE = 26;
const STICKY_TRAIL_STEP = 20;
const TRAIL_R = 16;
const TRAIL_SLOW = 0.25;
const TRAIL_MS = 3000;
const PUDDLE_R = 62;
const PUDDLE_SLOW = 0.4;
const PUDDLE_MS = 4500;
const CUBE_R = 30;
const CAUGHT_MAX = 8;
const SPIT_SPEED = 640;
const SPIT_RANGE = 620;
const SPIT_GAP_MS = 110;
const SPIT_MIN = 4;
const SPIT_MAX = 26;

// ── Mutations ────────────────────────────────────────────────────────────────
const SNACK_MUT_MS = 30000;
const SLIDE_MUT_MS = 20000;
const FROST_SLOW = 0.3;
const FROST_SLOW_MS = 2000;
const FIERY_DMG = 1.3;
const BURN_DPS = 4;
const BURN_MS = 3000;
const BURN_TICK_MS = 500;
const FIRE_PATCH_R = 50;
const FIRE_PATCH_DPS = 6;
const FIRE_PATCH_MS = 4000;
const FROSTY_PUDDLE_SLOW = 0.55;
const FROSTY_PUDDLE_MS = 1.6;
const FURIOUS_SIZE = 1.4;
const FURIOUS_TIRED_MAX = 5000;
const FROSTY_AURA_R = 120;
const FROSTY_AURA_SLOW = 0.4;
const FIERY_CUBE_DMG = 6;
const FIERY_CUBE_TICK = 500;
/** Friendly: the three bits land this far from the spot, and do this much of the slime's work each. */
const BIT_SPREAD = 56;
const BIT_OUT_MS = 180;
const BIT_SCALE = 0.6;
const BIT_REACH = 0.72;

// ── Slime Snack (E) ──────────────────────────────────────────────────────────
const SNACK_SPEED = 600;
const SNACK_RANGE = 480;
const SNACK_DMG = 4;
const MARK_MS = 8000;

// ── Slime Shield (R) ─────────────────────────────────────────────────────────
const SHIELD_HP = 70;
const SHIELD_FRIENDLY_HP = 105;
const SHIELD_TIRED_MS = 12000;
const SHIELD_SLAM_R = 85;
const SHIELD_SLAM_DMG = 14;
const SHIELD_SLAM_STUN = 700;
const SHIELD_SLAM_MS = 1400;
const SHIELD_CATCH_R = 56;
const SHIELD_CATCH_MS = 5000;
const SHIELD_SPIT_DELAY = 350;
const SHIELD_PUDDLE_MS = 500;
const SHIELD_FURIOUS_SPEED = 1.25;
const SHIELD_ATTACKER_R = 460;

// ── Slippery Slide (F) ───────────────────────────────────────────────────────
const SLIDE_SPEED = 640;
const SLIDE_MS = 620;
const SLIDE_FURIOUS_SPEED = 2;
const SLIDE_FURIOUS_MS = 0.6;
const SLIDE_DROP = 18;
const SLIDE_TRAIL_R = 22;
const SLIDE_TRAIL_SLOW = 0.35;
const SLIDE_TRAIL_MS = 3500;
const SLIDE_STICKY_SLOW = 0.5;
const SLIDE_STICKY_MS = 5000;
const SLIDE_FROSTY_SLOW = 0.65;
const SLIDE_FIERY_DPS = 6;
const SLIDE_SLAM_MS = 230;
const SLIDE_SLAM_R = 55;
const SLIDE_SLAM_DMG = 9;
const SLIDE_STOCKY_RESIST = 0.5;
const SLIDE_RAM_DMG = 18;
const SLIDE_PICK_R = 38;
const SLIDE_SIDE_PX = 34;

// ── Slime Rain (Q) ───────────────────────────────────────────────────────────
const RAIN_COUNT = 50;
const RAIN_NEAR = 32;
const RAIN_NEAR_R = 170;
const RAIN_FALL_MS = 360;
const RAIN_STAY_MS = 3000;
const RAIN_BACK_SPEED = 720;
const RAIN_SLAM_R = 46;
const RAIN_SLAM_DMG = 9;
const RAIN_PUDDLE_R = 40;
const RAIN_PUDDLE_SLOW = 0.35;
const RAIN_PUDDLE_MS = 3000;
const RAIN_CUBE_R = 22;

// Focuses
/** Sledge: Slammy keeps pounding for as long as he sits there. */
const SLEDGE_SLAMS = 3;
const SLEDGE_GAP_MS = 800;
const SLEDGE_SLAM_R = 84;
const SLEDGE_CAUGHT_MAX = 3;
const SLEDGE_PUDDLE_MS = 2500;
/** Treat Bag: one treat feeds the whole litter; a hungry slime hardly tries. */
const TREAT_HUNGRY = 0.6;
const TREAT_SHIELD_HP = 45;
/** Fall Guy: a broken shield bursts, and the next slime steps in. */
const FALLGUY_BURST_R = 110;
const FALLGUY_BURST_DMG = 25;
const FALLGUY_TIRED_MS = 16000;
const FALLGUY_SLAM_DMG = 16;

const SLOW_CAP = 0.75;
const FX_MS = 480;

type FocusName = 'sledge' | 'treatbag' | 'fallguy';
const FOCUS_NAMES: FocusName[] = ['sledge', 'treatbag', 'fallguy'];
const MUT_HUES = new Set<number>(MUTS.map((m) => MUT_COLOR[m]));

interface Pt { x: number; y: number }
type SlimeState = 'home' | 'out' | 'sit' | 'back' | 'shield' | 'ride' | 'tired';

interface Bit { x: number; y: number; fx: number; fy: number; tx: number; ty: number; born: number; acted: boolean }

interface Slime {
  kind: SlimeKind;
  state: SlimeState;
  x: number;
  y: number;
  tx: number;
  ty: number;
  /** Chasing a marked enemy instead of a spot. */
  homing: Fighter | null;
  arrivedAt: number;
  sitUntil: number;
  acted: boolean;
  slams: number;
  tiredUntil: number;
  tiredMs: number;
  mut: SlimeMut | null;
  mutUntil: number;
  mutMs: number;
  hits: Set<Fighter>;
  caught: number[];
  bits: Bit[] | null;
  dropX: number;
  dropY: number;
  touchAt: number;
  hop: number;
  seed: number;
}

interface Puddle {
  x: number; y: number; r: number; slow: number; born: number; until: number;
  burn: number; frost: boolean; seed: number; base: number;
}

interface Treat { x: number; y: number; vx: number; vy: number; traveled: number }
interface Spit { x: number; y: number; vx: number; vy: number; dmg: number; traveled: number }
interface Shield {
  kind: SlimeKind; mut: SlimeMut | null; hp: number; max: number;
  nextSlam: number; nextCatch: number; held: { dmg: number; at: number } | null;
  hurtAt: number; lastPuddle: number; prev: ((amount: number) => boolean) | null;
  /** The absorber this shield installed — only ever swapped back out if it is still the one there. */
  fn: ((amount: number) => boolean) | null;
  on: Fighter | null;
}
interface Slide {
  kind: SlimeKind; mut: SlimeMut | null; ang: number; born: number; ms: number; speed: number;
  lastX: number; lastY: number; nextSlam: number; hits: Set<Fighter>;
}
interface Drop {
  kind: SlimeKind; x: number; y: number; landAt: number; landed: boolean; seed: number;
  back: boolean; bx: number; by: number; gone: boolean;
}
interface Rain { born: number; drops: Drop[] }
interface Fx { kind: 'slam' | 'splat'; x: number; y: number; r: number; born: number; seed: number; frost: boolean; fire: boolean; color: number }

interface Side {
  slimes: Slime[];
  order: SlimeKind[];
  treats: Treat[];
  puddles: Puddle[];
  spits: Spit[];
  spitQueue: { dmg: number; at: number }[];
  shield: Shield | null;
  slide: Slide | null;
  rain: Rain | null;
  mark: { target: Fighter; until: number } | null;
  fx: Fx[];
}

const makeSlime = (kind: SlimeKind, i: number): Slime => ({
  kind, state: 'home', x: 0, y: 0, tx: 0, ty: 0, homing: null, arrivedAt: 0, sitUntil: 0, acted: false, slams: 0,
  tiredUntil: 0, tiredMs: 1, mut: null, mutUntil: 0, mutMs: 1, hits: new Set(), caught: [], bits: null,
  dropX: 0, dropY: 0, touchAt: 0, hop: 0, seed: i * 2.3 + Math.random(),
});

const makeSide = (): Side => ({
  slimes: KINDS.map((k, i) => makeSlime(k, i)), order: [...KINDS], treats: [], puddles: [], spits: [], spitQueue: [],
  shield: null, slide: null, rain: null, mark: null, fx: [],
});

interface Victim { slows: { pct: number; until: number }[]; burn: { dps: number; until: number; by: Owner; acc: number } | null }

/** A small seeded generator, so both machines can lay the same rain from one number. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The kit's one arena extra: where the slime strip sits, under the top health bar. */
export interface GooExtras { stripTop: () => number }

/**
 * Slime (id `goo` — `slime` is Venom) — a blobby caretaker of three slimes. See `src/elements/goo.ts`.
 *
 * - **Slime Time** (passive) — Slammy, Sticky and Stocky wait in a queue, shown as a strip under the
 *   top health bar; drag them there to reorder. A launched slime flies to the cursor, does its job,
 *   sits 3s and comes home. Slammy slams; Sticky leaves a slowing trail and puddle; Stocky puffs
 *   into a cube that catches enemy shots and spits them all back when it gets home.
 * - **Slime Snack** — a treat. On one of your slimes out in the field: a random mutation (Frosty,
 *   Fiery, Friendly, Furious) for 30s. On an enemy: marked 8s, and every slime homes on them.
 * - **Slime Shield** — the next slime becomes a shield that soaks hits until it breaks, then is
 *   exhausted 12s. Each kind and mutation adds its own trick.
 * - **Slippery Slide** — ride the next slime forward on a slowing trail; slimes you run over come
 *   straight home (and catch the rider's mutation for 20s).
 * - **Slime Rain** — fifty slimes of every kind fall from the sky, then hop back home and vanish.
 *
 * Slows land on `Fighter.gooSlowMult` (one writer: this kit), Stocky's slide resist on
 * `Fighter.gooIncomingMult`. Online the owner's sim decides every hit, slow and mutation; what the
 * other machine cannot derive travels as `goox-*` pseudo-casts (see `replayNet`).
 */
export class GooKit implements KitModule {
  readonly id = GOO_ELEMENT_ID;
  private api: KitArenaApi & GooExtras;
  private readonly pcol: GooColorFn;
  private readonly ncol: GooColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private slimeGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private skyGfx: Phaser.GameObjects.Graphics | null = null;
  private stripGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private victims = new Map<Fighter, Victim>();
  private slowed = new Set<Fighter>();
  private holds = new Map<Fighter, number>();
  private chilledShots = new WeakSet<Projectile>();
  private ptrWas = false;
  private drag: { index: number; x: number; y: number; hover: number } | null = null;
  private t = 0;

  constructor(api: KitArenaApi & GooExtras) {
    this.api = api;
    this.pcol = (base) => this.paint('player', base);
    this.ncol = (base) => this.paint('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): GooColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  /** Mutation colours say which mutation it is, so a focus leaves them alone. */
  private paint(owner: Owner, base: number): number {
    return MUT_HUES.has(base) && this.focused(owner) ? base : this.api.color(owner, base);
  }
  private focus(owner: Owner, name: FocusName): boolean { return this.api.hasFocus(owner, `goo-${name}`); }
  private focused(owner: Owner): boolean { return FOCUS_NAMES.some((n) => this.focus(owner, n)); }
  private slamDmg(owner: Owner): number { return this.focus(owner, 'fallguy') ? FALLGUY_SLAM_DMG : SLAM_DMG; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private slime(owner: Owner, kind: SlimeKind): Slime { return this.side(owner).slimes.find((s) => s.kind === kind)!; }

  private isGoo(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === GOO_ELEMENT_ID : this.api.npcElementId === GOO_ELEMENT_ID;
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

  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: f, sourceX: f.x, sourceY: f.y, ...opts });
  }

  /** A hit from a slime: a Fiery one hits harder and burns, a Frosty one slows. */
  private slimeHit(owner: Owner, t: Fighter, dmg: number, mut: SlimeMut | null): void {
    if (!this.simulates(owner) || !this.alive(t)) return;
    if (!mut && this.focus(owner, 'treatbag')) dmg *= TREAT_HUNGRY;
    this.hit(owner, t, mut === 'fiery' ? dmg * FIERY_DMG : dmg);
    if (mut === 'fiery') this.burn(owner, t, BURN_DPS, BURN_MS);
    if (mut === 'frosty') this.slow(owner, t, FROST_SLOW, FROST_SLOW_MS);
  }

  private clampToArena(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private place(f: Fighter, x: number, y: number): void {
    if (!this.owns(f)) return;
    const p = this.clampToArena(x, y, this.bodyR(f));
    f.setPosition(p.x, p.y);
    (f.body as Phaser.Physics.Arcade.Body | null)?.updateFromGameObject?.();
  }

  /** Stun a body for `ms` (its own machine holds it; the local player loses WASD through `isPlayerControlLost`). */
  private hold(f: Fighter, ms: number): void {
    if (!this.owns(f)) return;
    this.holds.set(f, Math.max(this.holds.get(f) ?? 0, this.now + ms));
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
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

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return Math.atan2(p.worldY - f.y, p.worldX - f.x);
    }
    const t = this.nearest(owner, f.x, f.y);
    return t ? Math.atan2(t.y - f.y, t.x - f.x) : f.facingAngle;
  }

  private addFx(owner: Owner, kind: Fx['kind'], x: number, y: number, r = 0, color: number = GOO.lime, frost = false, fire = false): void {
    this.side(owner).fx.push({ kind, x, y, r, born: this.now, seed: Math.random() * 10, frost, fire, color });
  }

  private wobble(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof GooAvatar) av.wobble = 1;
  }

  // ── The queue ──────────────────────────────────────────────────────────────

  /** The first slime in the queue that is home. */
  private nextHome(owner: Owner): Slime | null {
    const s = this.side(owner);
    for (const k of s.order) {
      const sl = this.slime(owner, k);
      if (sl.state === 'home') return sl;
    }
    return null;
  }

  hasHome(owner: Owner): boolean { return !!this.nextHome(owner); }

  private sitMs(sl: Slime): number { return sl.mut === 'furious' ? SIT_MS / 2 : SIT_MS; }
  private size(mut: SlimeMut | null): number { return mut === 'furious' ? FURIOUS_SIZE : 1; }

  private mutate(owner: Owner, sl: Slime, mut: SlimeMut, ms: number): void {
    sl.mut = mut;
    sl.mutMs = ms;
    sl.mutUntil = this.now + ms;
    this.addFx(owner, 'splat', sl.x, sl.y, 0, MUT_COLOR[mut]);
    this.sfx(owner, 'mutate', sl.x, 1.2, 0.5);
    this.relay(owner, `goox-mut:${KINDS.indexOf(sl.kind)}:${MUTS.indexOf(mut)}:${ms}`);
  }

  private exhaust(owner: Owner, sl: Slime, ms: number): void {
    const f = this.fighter(owner);
    const dur = sl.mut === 'furious' ? Math.min(ms, FURIOUS_TIRED_MAX) : ms;
    sl.state = 'tired';
    sl.tiredUntil = this.now + dur;
    sl.tiredMs = dur;
    sl.x = f.x;
    sl.y = f.y;
  }

  /** A slime is home: back in the queue. Stocky spits out everything it caught. */
  private goHome(owner: Owner, sl: Slime): void {
    const s = this.side(owner);
    if (sl.bits) this.reform(owner, sl);
    sl.state = 'home';
    sl.homing = null;
    sl.hits.clear();
    if (sl.caught.length) {
      let at = Math.max(this.now, ...s.spitQueue.map((q) => q.at)) + 60;
      for (const dmg of sl.caught) { s.spitQueue.push({ dmg, at }); at += SPIT_GAP_MS; }
      sl.caught = [];
    }
    sl.hop = 1;
  }

  private reform(owner: Owner, sl: Slime): void {
    for (const b of sl.bits ?? []) this.addFx(owner, 'splat', b.x, b.y, 0, KIND_COLORS[sl.kind].body);
    sl.bits = null;
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: the next slime in the queue flies to the cursor (or after a marked enemy). */
  doLaunch(owner: Owner, tx: number, ty: number): void {
    const sl = this.nextHome(owner);
    if (!sl) return;
    const f = this.fighter(owner);
    const s = this.side(owner);
    const d = Math.hypot(tx - f.x, ty - f.y);
    const k = d > LAUNCH_RANGE ? LAUNCH_RANGE / d : 1;
    const p = this.clampToArena(f.x + (tx - f.x) * k, f.y + (ty - f.y) * k);
    sl.state = 'out';
    sl.x = f.x;
    sl.y = f.y;
    sl.tx = p.x;
    sl.ty = p.y;
    sl.dropX = f.x;
    sl.dropY = f.y;
    sl.hits.clear();
    sl.caught = [];
    sl.bits = null;
    sl.acted = false;
    sl.homing = s.mark && this.alive(s.mark.target) && this.now < s.mark.until ? s.mark.target : null;
    this.avatar(owner)?.play('punch', Math.atan2(p.y - f.y, p.x - f.x));
    this.wobble(owner);
    this.sfx(owner, 'boing', f.x, sl.kind === 'stocky' ? 0.8 : sl.kind === 'slammy' ? 1 : 1.3, 0.5);
  }

  /** E: throw a treat. */
  doSnack(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.side(owner).treats.push({
      x: f.x + Math.cos(ang) * 18, y: f.y + Math.sin(ang) * 18,
      vx: Math.cos(ang) * SNACK_SPEED, vy: Math.sin(ang) * SNACK_SPEED, traveled: 0,
    });
    this.avatar(owner)?.play('punch', ang);
    this.sfx(owner, 'whoosh', f.x, 1.6, 0.35);
  }

  /** R: the next slime in the queue becomes a shield. */
  doShield(owner: Owner): void {
    const s = this.side(owner);
    if (s.shield) return;
    const sl = this.nextHome(owner);
    if (!sl) return;
    const f = this.fighter(owner);
    sl.state = 'shield';
    const base = this.focus(owner, 'treatbag') ? TREAT_SHIELD_HP : SHIELD_HP;
    const max = sl.mut === 'friendly' ? base * SHIELD_FRIENDLY_HP / SHIELD_HP : base;
    const sh: Shield = {
      kind: sl.kind, mut: sl.mut, hp: max, max, nextSlam: this.now + 400, nextCatch: this.now, held: null,
      hurtAt: 0, lastPuddle: 0, prev: f.damageAbsorber, fn: null, on: f,
    };
    s.shield = sh;
    sh.fn = (amount: number) => this.absorb(owner, sh, amount);
    f.damageAbsorber = sh.fn;
    this.avatar(owner)?.play('flex');
    this.wobble(owner);
    this.sfx(owner, 'shield-up', f.x, 1.1, 0.6);
    this.sfx(owner, 'slime-splat', f.x, 0.9, 0.4);
  }

  /** F: hop on the next slime and slide forward. */
  doSlide(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    if (s.slide) return;
    const sl = this.nextHome(owner);
    if (!sl) return;
    const f = this.fighter(owner);
    sl.state = 'ride';
    const furious = sl.mut === 'furious';
    s.slide = {
      kind: sl.kind, mut: sl.mut, ang: Math.atan2(ty - f.y, tx - f.x), born: this.now,
      ms: SLIDE_MS * (furious ? SLIDE_FURIOUS_MS : 1), speed: SLIDE_SPEED * (furious ? SLIDE_FURIOUS_SPEED : 1),
      lastX: f.x, lastY: f.y, nextSlam: this.now + 80, hits: new Set(),
    };
    this.avatar(owner)?.play('dash', s.slide.ang);
    this.sfx(owner, 'slime-splat', f.x, 0.8, 0.6);
    this.sfx(owner, 'skate', f.x, 1.3, 0.4);
  }

  /** Q: fifty slimes fall from the sky. */
  doRain(owner: Owner): void {
    const f = this.fighter(owner);
    this.avatar(owner)?.play('raise');
    this.wobble(owner);
    this.sfx(owner, 'rain', f.x, 1.2, 0.7);
    // Only the owner lays the rain; the other machine gets the seed.
    if (!this.simulates(owner)) return;
    const seed = Math.floor(Math.random() * 1e9);
    const t = this.nearest(owner, f.x, f.y);
    let cx = t ? t.x : f.x;
    let cy = t ? t.y : f.y;
    if (owner === 'player' && !t) { cx = this.api.pointer.worldX; cy = this.api.pointer.worldY; }
    this.spawnRain(owner, seed, cx, cy, false);
    this.relay(owner, `goox-rain:${seed}:${Math.round(cx)}:${Math.round(cy)}`);
  }

  private spawnRain(owner: Owner, seed: number, cx: number, cy: number, mirror: boolean): void {
    const r = rng(seed);
    const b = this.api.bounds;
    const born = this.now;
    const drops: Drop[] = [];
    for (let i = 0; i < RAIN_COUNT; i++) {
      let x: number;
      let y: number;
      if (i < RAIN_NEAR) {
        const ang = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * RAIN_NEAR_R;
        x = cx + Math.cos(ang) * d;
        y = cy + Math.sin(ang) * d;
      } else {
        x = b.left + 30 + r() * (b.width - 60);
        y = b.top + 30 + r() * (b.height - 60);
      }
      const p = this.clampToArena(x, y, 20);
      drops.push({
        kind: KINDS[i % 3], x: mirror ? this.api.width - p.x : p.x, y: p.y,
        landAt: born + 250 + i * 34 + r() * 80, landed: false, seed: r() * 10, back: false, bx: 0, by: 0, gone: false,
      });
    }
    // Shuffle the landing order so it is not all Slammy, then Sticky, then Stocky in a ring.
    for (let i = drops.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const la = drops[i].landAt;
      drops[i].landAt = drops[j].landAt;
      drops[j].landAt = la;
    }
    this.side(owner).rain = { born, drops };
  }

  // ── What the slimes do ─────────────────────────────────────────────────────

  private victim(f: Fighter): Victim {
    let v = this.victims.get(f);
    if (!v) { v = { slows: [], burn: null }; this.victims.set(f, v); }
    return v;
  }

  private slow(owner: Owner, t: Fighter, pct: number, ms: number): void {
    if (!this.simulates(owner)) return;
    this.victim(t).slows.push({ pct, until: this.now + ms });
  }

  private burn(owner: Owner, t: Fighter, dps: number, ms: number): void {
    if (!this.simulates(owner)) return;
    ms = Math.round(ms * t.statusDurMult);
    const v = this.victim(t);
    if (v.burn && v.burn.dps > dps && v.burn.until > this.now + ms) return;
    v.burn = { dps: Math.max(dps, v.burn?.dps ?? 0), until: this.now + ms, by: owner, acc: v.burn?.acc ?? 0 };
  }

  /** Every Goo slow on a body right now — timed ones and the puddles it stands in. */
  private slowOf(f: Fighter): number {
    const v = this.victims.get(f);
    let keep = 1;
    if (v) for (const s of v.slows) if (this.now < s.until) keep *= 1 - s.pct;
    let puddle = 0;
    for (const owner of BOTH) {
      if (!this.targetsOf(owner).includes(f)) continue;
      for (const p of this.side(owner).puddles) {
        if (Math.hypot(f.x - p.x, (f.y - p.y) / 0.62) <= p.r + this.bodyR(f) * 0.5) puddle = Math.max(puddle, p.slow);
      }
    }
    keep *= 1 - puddle;
    return Math.min(SLOW_CAP, 1 - keep);
  }

  isSlowed(f: Fighter): boolean { return this.slowOf(f) > 0.01; }

  private slamAt(owner: Owner, x: number, y: number, r: number, dmg: number, mut: SlimeMut | null): void {
    r = splashOf(this.fighter(owner), r);
    this.addFx(owner, 'slam', x, y, r, GOO.slammy, mut === 'frosty', mut === 'fiery');
    this.sfx(owner, 'stone-slam', x, 1.3, 0.55);
    this.sfx(owner, 'slime-splat', x, 0.8, 0.45);
    if (mut === 'fiery') this.addPuddle(owner, x, y, FIRE_PATCH_R, 0, FIRE_PATCH_MS, FIRE_PATCH_DPS, false, GOO.fiery);
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) > r + this.bodyR(t)) continue;
      let d = dmg;
      if (mut === 'frosty' && this.isSlowed(t)) {
        // Shatter the slow for a big hit.
        d += FROST_DETONATE;
        const v = this.victims.get(t);
        if (v) v.slows = [];
        this.addFx(owner, 'slam', t.x, t.y, 40, GOO.frosty, true, false);
        this.sfx(owner, 'ice-shatter', t.x, 1.1, 0.6);
        this.hit(owner, t, d);
        continue;
      }
      this.slimeHit(owner, t, d, mut);
    }
  }

  private addPuddle(owner: Owner, x: number, y: number, r: number, slow: number, ms: number, burn: number, frost: boolean, base: number = GOO.lime): void {
    const s = this.side(owner);
    r = splashOf(this.fighter(owner), r);
    s.puddles.push({ x, y, r, slow, born: this.now, until: this.now + ms, burn, frost, seed: Math.random() * 10, base });
    if (s.puddles.length > 140) s.puddles.shift();
  }

  /** Sticky's big puddle where it lands. */
  private puddleAt(owner: Owner, x: number, y: number, mut: SlimeMut | null, scale: number): void {
    const frosty = mut === 'frosty';
    this.addPuddle(owner, x, y, PUDDLE_R * scale * this.size(mut), frosty ? FROSTY_PUDDLE_SLOW : PUDDLE_SLOW,
      (this.focus(owner, 'sledge') ? SLEDGE_PUDDLE_MS : PUDDLE_MS) * (frosty ? FROSTY_PUDDLE_MS : 1), mut === 'fiery' ? FIRE_PATCH_DPS : 0, frosty, GOO.sticky);
    this.sfx(owner, 'slime-splat', x, 1.1, 0.5);
    this.addFx(owner, 'splat', x, y, 0, GOO.sticky);
  }

  /** A hostile shot (aimed at `owner`'s side) that is still live. */
  private hostile(p: Projectile, owner: Owner): boolean {
    if (!p.active || p.isHeal || p.damage <= 0) return false;
    const shooter: Owner = p.isFromPlayer ? 'player' : 'npc';
    if (shooter === owner) return false;
    // Invasion: the npc slot is a co-op ally, and its shots are friendly.
    return !(this.api.isInvasion && shooter === 'npc');
  }

  private kill(p: Projectile): void {
    p.setActive(false).setVisible(false);
    (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
  }

  /** Every hostile shot inside one of these circles is swallowed; returns their damage. */
  private catchShots(owner: Owner, zones: { x: number; y: number; r: number }[], max = Infinity): number[] {
    const got: number[] = [];
    if (!zones.length) return got;
    for (const go of this.api.projectiles.getChildren()) {
      if (got.length >= max) break;
      const p = go as Projectile;
      if (!this.hostile(p, owner)) continue;
      const pr = Math.max(4, p.displayWidth * 0.4);
      if (!zones.some((z) => Math.hypot(p.x - z.x, p.y - z.y) <= z.r + pr)) continue;
      got.push(p.damage);
      this.kill(p);
    }
    return got;
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const owner of BOTH) this.dropShield(owner);
    this.sides = { player: makeSide(), npc: makeSide() };
    for (const f of this.slowed) f.gooSlowMult = 1;
    this.slowed.clear();
    this.victims.clear();
    this.holds.clear();
    this.chilledShots = new WeakSet();
    this.ptrWas = false;
    this.drag = null;
    this.t = 0;
    for (const f of [this.api.player, this.api.npc]) if (f) { f.gooIncomingMult = 1; f.gooSlowMult = 1; }
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.slimeGfx, this.airGfx, this.skyGfx, this.stripGfx]) g?.destroy();
    this.groundGfx = this.slimeGfx = this.airGfx = this.skyGfx = this.stripGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.skyGfx) this.skyGfx = scene.add.graphics().setDepth(2.2).setScrollFactor(0);
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.slimeGfx) this.slimeGfx = scene.add.graphics().setDepth(4.9);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
    if (!this.stripGfx) this.stripGfx = scene.add.graphics().setDepth(22).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new GooAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isGoo('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isGoo('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isGoo('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isGoo('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private busy(owner: Owner): boolean {
    const s = this.side(owner);
    return !!(s.puddles.length || s.treats.length || s.spits.length || s.spitQueue.length || s.shield || s.slide
      || s.rain || s.fx.length || s.slimes.some((sl) => sl.state !== 'home'));
  }

  private idle(): boolean {
    if (this.isGoo('player') || this.isGoo('npc')) return false;
    if (this.victims.size || this.slowed.size || this.playerAvatar || this.npcAvatar) return false;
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
      const up = this.isGoo(owner) && this.alive(this.fighter(owner));
      if (!up) this.dropSide(owner);
      this.tickMark(owner);
      this.tickSlimes(owner, dt, up);
      this.tickTreats(owner, dt);
      this.tickShield(owner);
      this.tickSlide(owner, dt);
      this.tickRain(owner, dt);
      this.tickSpits(owner, dt);
      this.tickPuddles(owner);
      const s = this.side(owner);
      s.fx = s.fx.filter((e) => this.now - e.born < FX_MS);
    }
    this.tickVictims(dt);
    this.draw();
    this.updateAvatars(delta);
  }

  /** The Slime on this side is gone: the slimes go home, the shield drops, the ride stops. */
  private dropSide(owner: Owner): void {
    const s = this.side(owner);
    this.dropShield(owner);
    s.slide = null;
    s.spitQueue = [];
    s.mark = null;
    for (const sl of s.slimes) {
      if (sl.state === 'home' || sl.state === 'tired') continue;
      sl.state = 'home';
      sl.bits = null;
      sl.caught = [];
    }
    const f = this.fighter(owner);
    if (f) f.gooIncomingMult = 1;
  }

  private tickMark(owner: Owner): void {
    const s = this.side(owner);
    if (s.mark && (this.now >= s.mark.until || !this.alive(s.mark.target))) s.mark = null;
  }

  private tickSlimes(owner: Owner, dt: number, up: boolean): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const now = this.now;
    let homeIdx = 0;
    for (const k of s.order) {
      const sl = this.slime(owner, k);
      if (sl.mut && now >= sl.mutUntil) sl.mut = null;
      sl.hop = Math.max(0, sl.hop - dt * 3);
      switch (sl.state) {
        case 'home': {
          // Trailing the caretaker in a little line.
          const ang = (f?.facingAngle ?? 0) + Math.PI + (homeIdx - 1) * 0.55;
          const d = 30 + homeIdx * 4;
          const hx = (f?.x ?? 0) + Math.cos(ang) * d;
          const hy = (f?.y ?? 0) + Math.sin(ang) * d * 0.7 + 6;
          const kk = Math.min(1, dt * 9);
          sl.x += (hx - sl.x) * kk;
          sl.y += (hy - sl.y) * kk;
          if (!Number.isFinite(sl.x)) { sl.x = hx; sl.y = hy; }
          homeIdx++;
          break;
        }
        case 'tired':
          sl.x = f?.x ?? sl.x;
          sl.y = f?.y ?? sl.y;
          if (now >= sl.tiredUntil) { sl.state = 'home'; sl.hop = 1; this.sfx(owner, 'bubble', sl.x, 1.3, 0.35); }
          break;
        case 'out':
          if (s.mark && this.alive(s.mark.target) && !sl.homing) sl.homing = s.mark.target;
          this.tickOut(owner, sl, dt);
          break;
        case 'sit':
          this.tickSit(owner, sl, dt);
          break;
        case 'back':
          this.tickBack(owner, sl, dt, up);
          break;
        default: {
          // Shield or ride: riding with the caretaker.
          sl.x = f?.x ?? sl.x;
          sl.y = f?.y ?? sl.y;
          break;
        }
      }
    }
  }

  /** Sticky lays a trail behind it as it goes. */
  private trail(owner: Owner, sl: Slime): void {
    if (sl.kind !== 'sticky') return;
    if (Math.hypot(sl.x - sl.dropX, sl.y - sl.dropY) < STICKY_TRAIL_STEP) return;
    sl.dropX = sl.x;
    sl.dropY = sl.y;
    const frosty = sl.mut === 'frosty';
    this.addPuddle(owner, sl.x, sl.y, TRAIL_R * this.size(sl.mut), frosty ? TRAIL_SLOW * 1.6 : TRAIL_SLOW,
      TRAIL_MS * (frosty ? FROSTY_PUDDLE_MS : 1), sl.mut === 'fiery' ? FIRE_PATCH_DPS : 0, frosty, GOO.sticky);
  }

  /** On its way: bonking enemies it passes through. */
  private bonk(owner: Owner, sl: Slime, x: number, y: number): void {
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (sl.hits.has(t) || Math.hypot(t.x - x, t.y - y) > this.bodyR(t) + BONK_PAD * this.size(sl.mut)) continue;
      sl.hits.add(t);
      this.slimeHit(owner, t, BONK_DMG, sl.mut);
      if (sl.kind === 'sticky') this.slow(owner, t, STICKY_BONK_SLOW, STICKY_BONK_MS);
      this.addFx(owner, 'splat', t.x, t.y, 0, KIND_COLORS[sl.kind].body);
      this.sfx(owner, 'slime-splat', t.x, 1.4, 0.4);
    }
  }

  private tickOut(owner: Owner, sl: Slime, dt: number): void {
    let tx = sl.tx;
    let ty = sl.ty;
    let reach = ARRIVE_PX;
    if (sl.homing) {
      if (this.alive(sl.homing)) { tx = sl.homing.x; ty = sl.homing.y; reach = this.bodyR(sl.homing) * 0.6 + ARRIVE_PX; }
      else sl.homing = null;
    }
    const d = Math.hypot(tx - sl.x, ty - sl.y);
    const step = OUT_SPEED * dt;
    if (d <= Math.max(step, reach)) {
      sl.x = sl.homing ? sl.x + (tx - sl.x) * Math.min(1, step / Math.max(d, 1)) : tx;
      sl.y = sl.homing ? sl.y + (ty - sl.y) * Math.min(1, step / Math.max(d, 1)) : ty;
      this.arrive(owner, sl);
      return;
    }
    sl.x += ((tx - sl.x) / d) * step;
    sl.y += ((ty - sl.y) / d) * step;
    this.trail(owner, sl);
    this.bonk(owner, sl, sl.x, sl.y);
  }

  /** Where it lands, it gets to work. Friendly splits into three bits that each do it. */
  private arrive(owner: Owner, sl: Slime): void {
    sl.state = 'sit';
    sl.arrivedAt = this.now;
    sl.sitUntil = this.now + this.sitMs(sl);
    sl.acted = false;
    sl.slams = 0;
    sl.homing = null;
    sl.hop = 1;
    this.sfx(owner, 'slime-splat', sl.x, 1, 0.45);
    if (sl.mut === 'friendly') {
      const base = Math.random() * Math.PI * 2;
      sl.bits = [0, 1, 2].map((i) => {
        const a = base + (i * Math.PI * 2) / 3;
        const p = this.clampToArena(sl.x + Math.cos(a) * BIT_SPREAD, sl.y + Math.sin(a) * BIT_SPREAD, 16);
        return { x: sl.x, y: sl.y, fx: sl.x, fy: sl.y, tx: p.x, ty: p.y, born: this.now, acted: false };
      });
      this.sfx(owner, 'bubble', sl.x, 1.4, 0.45);
    }
  }

  /** The spots doing this slime's work right now: its three bits, or itself. */
  private spots(sl: Slime): { x: number; y: number; scale: number; ready: boolean }[] {
    if (!sl.bits) return [{ x: sl.x, y: sl.y, scale: 1, ready: true }];
    return sl.bits.map((b) => ({ x: b.x, y: b.y, scale: BIT_SCALE, ready: this.now - b.born >= BIT_OUT_MS }));
  }

  private tickSit(owner: Owner, sl: Slime, _dt: number): void {
    const now = this.now;
    if (sl.bits) {
      for (const b of sl.bits) {
        const k = Phaser.Math.Easing.Quadratic.Out(Math.min(1, (now - b.born) / BIT_OUT_MS));
        b.x = b.fx + (b.tx - b.fx) * k;
        b.y = b.fy + (b.ty - b.fy) * k;
      }
    }
    const mut = sl.mut;
    const sz = this.size(mut);
    const spots = this.spots(sl);
    const allReady = spots.every((p) => p.ready);

    if (sl.kind === 'slammy') {
      const slams = this.focus(owner, 'sledge') ? SLEDGE_SLAMS : 1;
      if (sl.slams < slams && allReady && now - sl.arrivedAt >= SLAM_WINDUP_MS + (sl.bits ? BIT_OUT_MS : 0) + sl.slams * SLEDGE_GAP_MS) {
        sl.slams++;
        sl.acted = sl.slams >= slams;
        for (const p of spots) {
          this.slamAt(owner, p.x, p.y, (this.focus(owner, 'sledge') ? SLEDGE_SLAM_R : SLAM_R) * sz * (sl.bits ? BIT_REACH : 1), this.slamDmg(owner) * p.scale, mut);
        }
        this.api.scene.cameras.main.shake(70, 0.0025);
      }
    } else if (sl.kind === 'sticky') {
      if (!sl.acted && allReady) {
        sl.acted = true;
        for (const p of spots) this.puddleAt(owner, p.x, p.y, mut, sl.bits ? BIT_REACH : 1);
      }
    } else if (allReady) {
      // Stocky: puffed up into a cube that swallows enemy shots.
      const r = CUBE_R * sz * (sl.bits ? BIT_REACH : 1);
      const zones = spots.map((p) => ({ x: p.x, y: p.y - r * 0.6, r }));
      if (!sl.acted) { sl.acted = true; this.sfx(owner, 'stretch', sl.x, 0.8, 0.5); }
      const room = (this.focus(owner, 'sledge') ? SLEDGE_CAUGHT_MAX : CAUGHT_MAX) - sl.caught.length;
      if (room > 0) {
        const got = this.catchShots(owner, zones, room);
        if (got.length) {
          sl.caught.push(...got);
          sl.hop = 0.6;
          this.sfx(owner, 'shield-absorb', sl.x, 1.3, 0.5);
        }
      }
      if (mut === 'frosty') this.chillShots(owner, spots.map((p) => ({ x: p.x, y: p.y, r: FROSTY_AURA_R * (sl.bits ? BIT_REACH : 1) })));
      if (mut === 'fiery' && this.simulates(owner) && now - sl.touchAt >= FIERY_CUBE_TICK) {
        sl.touchAt = now;
        for (const t of this.targetsOf(owner)) {
          if (!zones.some((z) => Math.hypot(t.x - z.x, t.y - (z.y + r * 0.6)) <= z.r + this.bodyR(t))) continue;
          this.slimeHit(owner, t, FIERY_CUBE_DMG, 'fiery');
        }
      }
    }

    if (now >= sl.sitUntil) {
      if (sl.bits) this.reform(owner, sl);
      sl.state = 'back';
      sl.dropX = sl.x;
      sl.dropY = sl.y;
      sl.hop = 1;
    }
  }

  private tickBack(owner: Owner, sl: Slime, dt: number, up: boolean): void {
    const f = this.fighter(owner);
    if (!up || !f) { sl.state = 'home'; return; }
    const d = Math.hypot(f.x - sl.x, f.y - sl.y);
    const step = BACK_SPEED * (sl.mut === 'furious' ? 2 : 1) * dt;
    if (d <= Math.max(step, HOME_PX)) {
      this.goHome(owner, sl);
      this.sfx(owner, 'bubble', f.x, 1.1, 0.35);
      return;
    }
    sl.x += ((f.x - sl.x) / d) * step;
    sl.y += ((f.y - sl.y) / d) * step;
    this.trail(owner, sl);
  }

  /** Frosty Stocky: hostile shots near the cube crawl. */
  private chillShots(owner: Owner, zones: { x: number; y: number; r: number }[]): void {
    for (const go of this.api.projectiles.getChildren()) {
      const p = go as Projectile;
      if (this.chilledShots.has(p) || !this.hostile(p, owner)) continue;
      if (!zones.some((z) => Math.hypot(p.x - z.x, p.y - z.y) <= z.r)) continue;
      this.chilledShots.add(p);
      const body = p.body as Phaser.Physics.Arcade.Body | null;
      if (body) body.velocity.scale(FROSTY_AURA_SLOW);
      p.setTint(0xbfe9ff);
    }
  }

  private tickTreats(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const b = this.api.bounds;
    for (let i = s.treats.length - 1; i >= 0; i--) {
      const tr = s.treats[i];
      tr.x += tr.vx * dt;
      tr.y += tr.vy * dt;
      tr.traveled += SNACK_SPEED * dt;
      let done = tr.traveled >= SNACK_RANGE || tr.x < b.left || tr.x > b.right || tr.y < b.top || tr.y > b.bottom;
      if (!done) {
        // One of our own slimes out in the field gobbles it up.
        const fed = s.slimes.find((sl) => (sl.state === 'out' || sl.state === 'sit' || sl.state === 'back')
          && (Math.hypot(sl.x - tr.x, sl.y - tr.y) <= 20 * this.size(sl.mut)
            || (sl.bits?.some((bt) => Math.hypot(bt.x - tr.x, bt.y - tr.y) <= 14) ?? false)));
        if (fed) {
          done = true;
          if (this.simulates(owner)) {
            for (const sl of this.focus(owner, 'treatbag') ? s.slimes : [fed]) {
              const pool = MUTS.filter((m) => m !== sl.mut);
              this.mutate(owner, sl, pool[Math.floor(Math.random() * pool.length)], SNACK_MUT_MS);
            }
          }
          fed.hop = 1;
          this.sfx(owner, 'bubble', tr.x, 0.9, 0.5);
        }
      }
      if (!done) {
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - tr.x, t.y - tr.y) > this.bodyR(t) + 8) continue;
          done = true;
          this.addFx(owner, 'splat', tr.x, tr.y, 0, GOO.treat);
          if (!this.simulates(owner)) break;
          this.hit(owner, t, SNACK_DMG);
          s.mark = { target: t, until: this.now + MARK_MS };
          this.sfx(owner, 'status-mark', t.x, 1.2, 0.6);
          if (t === this.api.npc) this.relay(owner, `goox-mk:${MARK_MS}`);
          break;
        }
      }
      if (done) s.treats.splice(i, 1);
    }
  }

  // ── Shield ─────────────────────────────────────────────────────────────────

  private absorb(owner: Owner, sh: Shield, amount: number): boolean {
    const s = this.side(owner);
    if (s.shield !== sh || amount <= 0) return amount <= 0 ? false : (sh.prev?.(amount) ?? false);
    const f = this.fighter(owner);
    sh.hp -= amount;
    sh.hurtAt = this.now;
    this.sfx(owner, 'shield-absorb', f.x, 1.1, 0.5);
    const attacker = this.nearest(owner, f.x, f.y, SHIELD_ATTACKER_R);
    if (attacker && sh.mut === 'fiery') this.burn(owner, attacker, BURN_DPS, BURN_MS);
    if (attacker && sh.mut === 'frosty') this.slow(owner, attacker, 0.4, 2500);
    if (sh.kind === 'sticky' && this.now - sh.lastPuddle >= SHIELD_PUDDLE_MS) {
      sh.lastPuddle = this.now;
      this.addPuddle(owner, f.x, f.y, 50, 0.4, 3500, sh.mut === 'fiery' ? FIRE_PATCH_DPS : 0, sh.mut === 'frosty', GOO.sticky);
    }
    if (sh.hp <= 0) {
      this.breakShield(owner);
      this.relay(owner, 'goox-sx');
    } else {
      this.relay(owner, `goox-shp:${Math.round(sh.hp)}`);
    }
    return true;
  }

  private breakShield(owner: Owner): void {
    const s = this.side(owner);
    const sh = s.shield;
    if (!sh) return;
    const f = this.fighter(owner);
    this.dropShield(owner);
    const sl = this.slime(owner, sh.kind);
    const fallguy = this.focus(owner, 'fallguy');
    this.exhaust(owner, sl, fallguy ? FALLGUY_TIRED_MS : SHIELD_TIRED_MS);
    this.addFx(owner, 'splat', f.x, f.y, 0, KIND_COLORS[sh.kind].body);
    this.sfx(owner, 'shield-break', f.x, 1.2, 0.6);
    this.sfx(owner, 'slime-splat', f.x, 0.7, 0.6);
    if (fallguy) {
      this.slamAt(owner, f.x, f.y, FALLGUY_BURST_R, FALLGUY_BURST_DMG, sh.mut);
      this.doShield(owner);
    }
  }

  /** Take the absorber off (the slime's state is the caller's business). */
  private dropShield(owner: Owner): void {
    const s = this.side(owner);
    const sh = s.shield;
    if (!sh) return;
    s.shield = null;
    const f = sh.on;
    if (f && f.damageAbsorber === sh.fn) f.damageAbsorber = sh.prev;
    const sl = this.slime(owner, sh.kind);
    if (sl.state === 'shield') sl.state = 'home';
  }

  private tickShield(owner: Owner): void {
    const s = this.side(owner);
    const sh = s.shield;
    if (!sh) return;
    const f = this.fighter(owner);
    const now = this.now;
    if (sh.kind === 'slammy' && now >= sh.nextSlam) {
      const slamR = splashOf(f, SHIELD_SLAM_R);
      const t = this.nearest(owner, f.x, f.y, slamR);
      if (t) {
        sh.nextSlam = now + SHIELD_SLAM_MS;
        const x = (f.x + t.x) / 2;
        const y = (f.y + t.y) / 2;
        this.addFx(owner, 'slam', x, y, splashOf(f, 55), GOO.slammy, sh.mut === 'frosty', sh.mut === 'fiery');
        this.sfx(owner, 'stone-slam', x, 1.2, 0.55);
        if (this.simulates(owner)) {
          for (const v of this.targetsOf(owner)) {
            if (Math.hypot(v.x - f.x, v.y - f.y) > slamR + this.bodyR(v)) continue;
            this.slimeHit(owner, v, SHIELD_SLAM_DMG, sh.mut);
            this.hold(v, SHIELD_SLAM_STUN);
            if (v === this.api.npc) this.relay(owner, `goox-st:${SHIELD_SLAM_STUN}`);
          }
        }
      }
    }
    if (sh.kind === 'stocky') {
      if (!sh.held && now >= sh.nextCatch) {
        const got = this.catchShots(owner, [{ x: f.x, y: f.y, r: SHIELD_CATCH_R }], 1);
        if (got.length) {
          sh.held = { dmg: got[0], at: now + SHIELD_SPIT_DELAY };
          sh.nextCatch = now + SHIELD_CATCH_MS;
          this.sfx(owner, 'shield-absorb', f.x, 1.4, 0.55);
        }
      }
      if (sh.held && now >= sh.held.at) {
        this.spit(owner, sh.held.dmg);
        sh.held = null;
      }
    }
  }

  // ── Spits (Stocky's caught shots, sent back) ───────────────────────────────

  private spit(owner: Owner, dmg: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const ang = this.aimOf(owner);
    this.side(owner).spits.push({
      x: f.x + Math.cos(ang) * 20, y: f.y + Math.sin(ang) * 20,
      vx: Math.cos(ang) * SPIT_SPEED, vy: Math.sin(ang) * SPIT_SPEED,
      dmg: Phaser.Math.Clamp(dmg, SPIT_MIN, SPIT_MAX), traveled: 0,
    });
    this.sfx(owner, 'snap-back', f.x, 1.2, 0.4);
  }

  private tickSpits(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const now = this.now;
    while (s.spitQueue.length && now >= s.spitQueue[0].at) this.spit(owner, s.spitQueue.shift()!.dmg);
    const b = this.api.bounds;
    for (let i = s.spits.length - 1; i >= 0; i--) {
      const p = s.spits[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.traveled += SPIT_SPEED * dt;
      let done = p.traveled >= SPIT_RANGE || p.x < b.left || p.x > b.right || p.y < b.top || p.y > b.bottom;
      if (!done) {
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - p.x, t.y - p.y) > this.bodyR(t) + 6) continue;
          done = true;
          this.hit(owner, t, p.dmg);
          this.addFx(owner, 'splat', p.x, p.y, 0, GOO.stocky);
          this.sfx(owner, 'projectile-impact', p.x, 1.1, 0.5);
          break;
        }
      }
      if (done) s.spits.splice(i, 1);
    }
  }

  // ── Slide ──────────────────────────────────────────────────────────────────

  private tickSlide(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const sd = s.slide;
    const f = this.fighter(owner);
    if (f) f.gooIncomingMult = sd && sd.kind === 'stocky' ? SLIDE_STOCKY_RESIST : 1;
    if (!sd || !f) return;
    const now = this.now;
    const cx = Math.cos(sd.ang);
    const cy = Math.sin(sd.ang);
    // The npc slides on its own here; the player through `playerVelocity`.
    if (owner === 'npc' && this.simulates('npc')) this.place(f, f.x + cx * sd.speed * dt, f.y + cy * sd.speed * dt);
    const riders: Pt[] = [{ x: f.x, y: f.y }];
    if (sd.mut === 'friendly') {
      riders.push({ x: f.x - cy * SLIDE_SIDE_PX, y: f.y + cx * SLIDE_SIDE_PX });
      riders.push({ x: f.x + cy * SLIDE_SIDE_PX, y: f.y - cx * SLIDE_SIDE_PX });
    }
    // The trail.
    if (Math.hypot(f.x - sd.lastX, f.y - sd.lastY) >= SLIDE_DROP) {
      sd.lastX = f.x;
      sd.lastY = f.y;
      const sticky = sd.kind === 'sticky';
      let slow = sticky ? SLIDE_STICKY_SLOW : SLIDE_TRAIL_SLOW;
      if (sd.mut === 'frosty') slow = Math.max(slow, SLIDE_FROSTY_SLOW);
      const ms = sticky ? SLIDE_STICKY_MS : SLIDE_TRAIL_MS;
      const r = (sticky ? SLIDE_TRAIL_R + 4 : SLIDE_TRAIL_R) * (sd.mut === 'furious' ? 1.2 : 1);
      for (const p of riders) {
        this.addPuddle(owner, p.x, p.y + 10, r, slow, ms, sd.mut === 'fiery' ? SLIDE_FIERY_DPS : 0, sd.mut === 'frosty', KIND_COLORS[sd.kind].body);
      }
    }
    // Slammy pounds the floor as it goes.
    if (sd.kind === 'slammy' && now >= sd.nextSlam) {
      sd.nextSlam = now + SLIDE_SLAM_MS;
      this.slamAt(owner, f.x + cx * 20, f.y + cy * 20, SLIDE_SLAM_R, SLIDE_SLAM_DMG, sd.mut);
    }
    // Furious rams.
    if (sd.mut === 'furious' && this.simulates(owner)) {
      for (const t of this.targetsOf(owner)) {
        if (sd.hits.has(t) || Math.hypot(t.x - f.x, t.y - f.y) > this.bodyR(t) + 24) continue;
        sd.hits.add(t);
        this.hit(owner, t, SLIDE_RAM_DMG);
        this.addFx(owner, 'splat', t.x, t.y, 0, GOO.furious);
        this.sfx(owner, 'hit-heavy', t.x, 1, 0.5);
      }
    }
    // Run over your own slimes: home they come, with the rider's mutation.
    if (this.simulates(owner)) {
      for (const sl of s.slimes) {
        if (sl.state !== 'out' && sl.state !== 'sit' && sl.state !== 'back') continue;
        const near = riders.some((p) => Math.hypot(sl.x - p.x, sl.y - p.y) <= SLIDE_PICK_R
          || (sl.bits?.some((b) => Math.hypot(b.x - p.x, b.y - p.y) <= SLIDE_PICK_R) ?? false));
        if (!near) continue;
        this.goHome(owner, sl);
        this.addFx(owner, 'splat', sl.x, sl.y, 0, KIND_COLORS[sl.kind].body);
        this.sfx(owner, 'bubble', sl.x, 1.5, 0.5);
        this.relay(owner, `goox-home:${KINDS.indexOf(sl.kind)}`);
        if (sd.mut) this.mutate(owner, sl, sd.mut, SLIDE_MUT_MS);
      }
    }
    if (now - sd.born >= sd.ms) {
      s.slide = null;
      const sl = this.slime(owner, sd.kind);
      if (sl.state === 'ride') { sl.state = 'home'; sl.hop = 1; }
      f.gooIncomingMult = 1;
      this.addFx(owner, 'splat', f.x, f.y + 10, 0, KIND_COLORS[sd.kind].body);
      this.sfx(owner, 'slime-splat', f.x, 1.2, 0.4);
    }
  }

  // ── Rain ───────────────────────────────────────────────────────────────────

  private tickRain(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const rain = s.rain;
    if (!rain) return;
    const now = this.now;
    const f = this.fighter(owner);
    const stocky: { x: number; y: number; r: number }[] = [];
    let live = 0;
    for (const d of rain.drops) {
      if (d.gone) continue;
      live++;
      if (!d.landed) {
        if (now < d.landAt + RAIN_FALL_MS) continue;
        d.landed = true;
        if (d.kind === 'slammy') this.slamAt(owner, d.x, d.y, RAIN_SLAM_R, RAIN_SLAM_DMG, null);
        else if (d.kind === 'sticky') {
          this.addPuddle(owner, d.x, d.y, RAIN_PUDDLE_R, RAIN_PUDDLE_SLOW, RAIN_PUDDLE_MS, 0, false, GOO.sticky);
          this.addFx(owner, 'splat', d.x, d.y, 0, GOO.sticky);
        } else this.addFx(owner, 'splat', d.x, d.y, 0, GOO.stocky);
        if (Math.random() < 0.3) this.sfx(owner, 'slime-splat', d.x, 0.9 + Math.random() * 0.6, 0.35);
        continue;
      }
      if (!d.back) {
        if (now - rain.born < RAIN_STAY_MS + (d.landAt - rain.born) * 0.3) {
          if (d.kind === 'stocky') stocky.push({ x: d.x, y: d.y - RAIN_CUBE_R * 0.6, r: RAIN_CUBE_R });
          continue;
        }
        d.back = true;
        d.bx = d.x;
        d.by = d.y;
      }
      // Hopping home, and gone when they get there — they do not join the queue.
      const tx = f?.x ?? d.bx;
      const ty = f?.y ?? d.by;
      const dist = Math.hypot(tx - d.bx, ty - d.by);
      const step = RAIN_BACK_SPEED * dt;
      if (dist <= Math.max(step, HOME_PX) || !this.alive(f)) { d.gone = true; continue; }
      d.bx += ((tx - d.bx) / dist) * step;
      d.by += ((ty - d.by) / dist) * step;
    }
    if (stocky.length) this.catchShots(owner, stocky);
    if (!live) s.rain = null;
  }

  private tickPuddles(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.puddles = s.puddles.filter((p) => now < p.until);
    if (!this.simulates(owner)) return;
    // Burning ground keeps a burn on whoever stands in it.
    for (const p of s.puddles) {
      if (p.burn <= 0) continue;
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - p.x, (t.y - p.y) / 0.62) > p.r + this.bodyR(t) * 0.5) continue;
        this.burn(owner, t, p.burn, 600);
      }
    }
  }

  /** Slows and burns for everyone the slimes have touched. */
  private tickVictims(dt: number): void {
    const now = this.now;
    const touched = new Set<Fighter>();
    const bodies = new Set<Fighter>();
    for (const owner of BOTH) {
      if (!this.simulates(owner)) continue;
      for (const t of this.targetsOf(owner)) bodies.add(t);
    }
    for (const f of this.victims.keys()) bodies.add(f);
    for (const f of bodies) {
      if (!this.alive(f)) { this.victims.delete(f); continue; }
      const v = this.victims.get(f);
      if (v) {
        v.slows = v.slows.filter((s) => now < s.until);
        const b = v.burn;
        if (b) {
          if (now >= b.until) v.burn = null;
          else {
            b.acc += dt * 1000;
            while (b.acc >= BURN_TICK_MS) {
              b.acc -= BURN_TICK_MS;
              this.hit(b.by, f, b.dps * (BURN_TICK_MS / 1000), { dot: true });
            }
          }
        }
        if (!v.slows.length && !v.burn) this.victims.delete(f);
      }
      const slow = this.slowOf(f);
      if (slow > 0) {
        f.gooSlowMult = 1 - slow;
        this.slowed.add(f);
        touched.add(f);
      }
    }
    for (const f of this.slowed) {
      if (touched.has(f)) continue;
      f.gooSlowMult = 1;
      this.slowed.delete(f);
    }
    for (const [f, until] of this.holds) if (!this.alive(f) || now >= until) this.holds.delete(f);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private stripSlots(owner: Owner): StripSlot[] {
    const now = this.now;
    return this.side(owner).order.map((k) => {
      const sl = this.slime(owner, k);
      const state = sl.state === 'home' ? 'ready' : sl.state === 'tired' ? 'tired' : sl.state === 'shield' ? 'shield'
        : sl.state === 'ride' ? 'ride' : 'out';
      return {
        kind: k, mut: sl.mut, state,
        tired: sl.state === 'tired' ? Math.max(0, (sl.tiredUntil - now) / sl.tiredMs) : 0,
        mutLeft: sl.mut ? Math.max(0, (sl.mutUntil - now) / sl.mutMs) : 0,
      };
    });
  }

  private draw(): void {
    const gg = this.groundGfx!;
    const sg = this.slimeGfx!;
    const ag = this.airGfx!;
    const kg = this.skyGfx!;
    const hg = this.stripGfx!;
    for (const g of [gg, sg, ag, kg, hg]) g.clear();
    const now = this.now;
    const t = this.t;

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      const f = this.fighter(owner);

      if (s.rain) {
        const age = now - s.rain.born;
        const a = Math.min(1, age / 300) * Math.min(1, Math.max(0, (RAIN_STAY_MS + 1800 - age) / 600));
        drawRainSky(kg, col, this.api.width, this.api.height, a, t);
      }

      for (const p of s.puddles) {
        drawPuddle(gg, col, p.x, p.y, p.r, (p.until - now) / 1000, t, p.seed, p.burn > 0, p.frost, p.base);
      }

      if (s.mark && this.alive(s.mark.target)) {
        const m = s.mark.target;
        drawMark(ag, col, m.x, m.y, this.bodyR(m), t, Math.min(1, (s.mark.until - now) / 400));
      }

      // The slimes out in the field.
      for (const sl of s.slimes) {
        if (sl.state === 'home' && !this.isGoo(owner)) continue;
        if (sl.state === 'tired' || sl.state === 'ride' || sl.state === 'shield') continue;
        const look = sl.state === 'home' ? (f?.facingAngle ?? 0) : Math.atan2(sl.ty - sl.y, sl.tx - sl.x);
        const flying = sl.state === 'out' || sl.state === 'back';
        const bob = flying ? -Math.abs(Math.sin(t * 14 + sl.seed)) * 8 : 0;
        const home = sl.state === 'home';
        const base = {
          kind: sl.kind, mut: sl.mut, size: (home ? 0.62 : 1) * this.size(sl.mut), look, alpha: 1, seed: sl.seed,
        };
        if (sl.state === 'sit' && sl.bits) {
          for (const b of sl.bits) {
            drawSlime(sg, col, b.x, b.y, { ...base, size: BIT_SCALE * this.size(sl.mut), squash: 0.1, puff: sl.kind === 'stocky' ? 0.5 : 0 }, t);
          }
          continue;
        }
        let squash = flying ? -0.25 : sl.hop * 0.5 * Math.sin(sl.hop * Math.PI);
        let raise = 0;
        let puff = 0;
        if (sl.state === 'sit') {
          const age = now - sl.arrivedAt;
          if (sl.kind === 'slammy') {
            const beat = age - Math.max(0, sl.slams - (sl.acted ? 1 : 0)) * SLEDGE_GAP_MS;
            raise = sl.acted ? 0 : Phaser.Math.Clamp(beat / SLAM_WINDUP_MS, 0, 1);
            if (sl.slams && age - SLAM_WINDUP_MS - (sl.slams - 1) * SLEDGE_GAP_MS < 200) squash = 0.6;
          }
          if (sl.kind === 'stocky') puff = Math.min(1, age / 160);
        }
        if (home) squash += Math.sin(t * 5 + sl.seed) * 0.08 - sl.hop * 0.3;
        drawSlime(sg, col, sl.x, sl.y + bob, { ...base, squash, raise, puff }, t);
        if (sl.kind === 'stocky' && sl.caught.length) {
          sl.caught.forEach((_, i) => drawCaught(ag, col, sl.x, sl.y - 14 - (puff * 12), t, i));
        }
      }

      // The shield: a dome, and the slime (or three) orbiting.
      if (s.shield && this.alive(f)) {
        const sh = s.shield;
        const hurt = Math.max(0, 1 - (now - sh.hurtAt) / 250);
        drawShieldDome(ag, col, f.x, f.y, sh.kind, sh.hp / sh.max, t, hurt);
        const n = sh.mut === 'friendly' ? Math.max(1, Math.ceil((sh.hp / sh.max) * 3)) : 1;
        for (let i = 0; i < n; i++) {
          const ang = t * 2.2 + (i * Math.PI * 2) / n;
          const ox = Math.cos(ang) * 34;
          const oy = Math.sin(ang) * 24;
          drawSlime(ag, col, f.x + ox, f.y + oy, {
            kind: sh.kind, mut: sh.mut, size: n > 1 ? 0.55 : 0.75, squash: 0, look: ang, alpha: 0.95, seed: i,
            puff: sh.kind === 'stocky' && sh.held ? 0.4 : 0, raise: sh.kind === 'slammy' ? Math.max(0, 1 - (sh.nextSlam - now) / SHIELD_SLAM_MS) : 0,
          }, t);
        }
      }

      // The ride: the slime under the caretaker, and the two Friendly outriders.
      if (s.slide && this.alive(f)) {
        const sd = s.slide;
        const cx = Math.cos(sd.ang);
        const cy = Math.sin(sd.ang);
        const look = { kind: sd.kind, mut: sd.mut, size: 1.05, squash: 0.45, look: sd.ang, alpha: 1, seed: 3 };
        drawSlime(sg, col, f.x, f.y + 14, look, t);
        if (sd.mut === 'friendly') {
          drawSlime(sg, col, f.x - cy * SLIDE_SIDE_PX, f.y + cx * SLIDE_SIDE_PX + 8, { ...look, size: 0.7 }, t);
          drawSlime(sg, col, f.x + cy * SLIDE_SIDE_PX, f.y - cx * SLIDE_SIDE_PX + 8, { ...look, size: 0.7 }, t);
        }
      }

      // The rain: shadows, falling slimes, the landed ones, and the hop home.
      if (s.rain) {
        for (const d of s.rain.drops) {
          if (d.gone) continue;
          const look = { kind: d.kind, mut: null, size: 0.72, look: Math.PI / 2, alpha: 1, seed: d.seed };
          if (!d.landed) {
            const k = Phaser.Math.Clamp((now - d.landAt) / RAIN_FALL_MS, 0, 1);
            if (now < d.landAt - 200) continue;
            drawRainShadow(gg, d.x, d.y, k);
            if (k > 0) drawSlime(ag, col, d.x, d.y - (1 - k) * (1 - k) * 420, { ...look, squash: -0.4 }, t);
          } else if (!d.back) {
            const age = now - (d.landAt + RAIN_FALL_MS);
            drawSlime(sg, col, d.x, d.y, {
              ...look, squash: Math.max(0, 0.6 - age / 300) + Math.sin(t * 5 + d.seed) * 0.06,
              puff: d.kind === 'stocky' ? Math.min(1, age / 160) * 0.5 : 0,
            }, t);
          } else {
            const bob = -Math.abs(Math.sin(t * 16 + d.seed)) * 7;
            drawSlime(sg, col, d.bx, d.by + bob, { ...look, squash: -0.25, alpha: 0.9 }, t);
          }
        }
      }

      for (const tr of s.treats) drawTreat(ag, col, tr.x, tr.y, t);
      for (const p of s.spits) drawSpit(ag, col, p.x, p.y, Math.atan2(p.vy, p.vx));
      for (const e of s.fx) {
        const k = (now - e.born) / FX_MS;
        if (e.kind === 'slam') drawSlam(ag, col, e.x, e.y, e.r, k, e.seed, e.frost, e.fire);
        else drawSplat(ag, col, e.x, e.y, k, e.seed, e.color);
      }

      // The npc's slimes as pips under its own health bar.
      if (owner === 'npc' && this.isGoo('npc') && this.alive(f) && f.visible) {
        drawPips(ag, col, f.x, f.y - 26, this.stripSlots('npc'));
      }
    }

    // The player's slime strip under the top health bar.
    if (this.isGoo('player') && this.alive(this.api.player)) {
      const rects = stripRects(this.api.width / 2, this.api.stripTop(), 3);
      const d = this.drag;
      // The strip is where you tell the slimes apart, so it keeps their own colours.
      drawStrip(hg, this.focused('player') ? (c) => c : this.pcol, rects, this.stripSlots('player'), t, d ? d.index : -1, d?.x ?? 0, d?.y ?? 0, d?.hover ?? -1);
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      const ang = s.slide ? s.slide.ang : this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(false);
      av.setHold(s.rain && !s.rain.drops.some((d) => d.landed) ? 'charge' : null, ang);
      if (av instanceof GooAvatar) av.riding = !!s.slide;
      av.update(delta, f.x, f.y - (s.slide ? 6 : 0), f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  /** The slime strip's slot under a screen point, or -1. */
  private stripSlotAt(sx: number, sy: number): number {
    const rects = stripRects(this.api.width / 2, this.api.stripTop(), 3);
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (sx >= r.x - 3 && sx <= r.right + 3 && sy >= r.y - 4 && sy <= r.bottom + 4) return i;
    }
    return -1;
  }

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isGoo('player')) { this.ptrWas = false; this.drag = null; return; }
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const s = this.sides.player;

    // Screen position for the strip (worldX/worldY are logical; the strip does not scroll).
    const cam = this.api.scene.cameras.main;
    const sx = pointer.worldX - cam.scrollX;
    const sy = pointer.worldY - cam.scrollY;
    const down = pointer.leftButtonDown();
    const pressed = down && !this.ptrWas;
    this.ptrWas = down;

    if (this.drag) {
      this.drag.x = sx;
      this.drag.y = sy;
      this.drag.hover = this.stripSlotAt(sx, sy);
      if (!down) {
        const from = this.drag.index;
        const to = this.drag.hover;
        this.drag = null;
        if (to >= 0 && to !== from) {
          const [k] = s.order.splice(from, 1);
          s.order.splice(to, 0, k);
          this.relay('player', `goox-ord:${s.order.map((x) => KINDS.indexOf(x)).join('.')}`);
          Sfx.playAt('ui-drop', p.x, { volume: 0.5 });
        }
      }
    } else if (pressed) {
      const slot = this.stripSlotAt(sx, sy);
      if (slot >= 0) {
        this.drag = { index: slot, x: sx, y: sy, hover: slot };
        Sfx.playAt('ui-drag', p.x, { volume: 0.5 });
      } else if (this.nextHome('player')) {
        p.castAbility(GOO_ID.launch, ctx());
      }
    }
    if (just(eKey)) p.castAbility(GOO_ID.snack, ctx());
    if (just(rKey) && !s.shield && this.nextHome('player')) p.castAbility(GOO_ID.shield, ctx());
    if (just(fKey) && !s.slide && this.nextHome('player')) p.castAbility(GOO_ID.slide, ctx());
    if (just(qKey)) p.castAbility(GOO_ID.rain, ctx());
  }

  playerVelocity(_speed: number): { vx: number; vy: number } | null {
    if (!this.isGoo('player')) return null;
    const sd = this.sides.player.slide;
    if (!sd) return null;
    return { vx: Math.cos(sd.ang) * sd.speed, vy: Math.sin(sd.ang) * sd.speed };
  }

  getPlayerSpeedMult(): number {
    const sh = this.sides.player.shield;
    return this.api.player.gooSlowMult * (sh && sh.mut === 'furious' ? SHIELD_FURIOUS_SPEED : 1);
  }

  getNpcSpeedMult(): number {
    const sh = this.sides.npc.shield;
    return this.api.npc.gooSlowMult * (sh && sh.mut === 'furious' ? SHIELD_FURIOUS_SPEED : 1);
  }

  isPlayerControlLost(): boolean {
    const me = this.api.player;
    const until = me ? this.holds.get(me) : undefined;
    return until !== undefined && this.now < until;
  }

  locksNpc(_time: number): boolean {
    return !!this.sides.npc.slide && this.isGoo('npc');
  }

  getBarRatio(abilityId: string, _time: number): number | null {
    if (!this.isGoo('player')) return null;
    if (abilityId === GOO_ID.launch || abilityId === GOO_ID.slide || abilityId === GOO_ID.shield) {
      if (abilityId === GOO_ID.shield && this.sides.player.shield) {
        const sh = this.sides.player.shield;
        return Math.max(0, sh.hp / sh.max);
      }
      return this.nextHome('player') ? null : 0;
    }
    return null;
  }

  /** Online pseudo-casts: anything `goox-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('goox-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const me = this.api.player;
    const s = this.sides.npc;
    switch (parts[0]) {
      case 'goox-ord': {
        const order = (parts[1] ?? '').split('.').map((x) => KINDS[Number(x)]).filter(Boolean);
        if (order.length === 3 && new Set(order).size === 3) s.order = order;
        break;
      }
      case 'goox-mut': {
        const kind = KINDS[n(1)];
        const mut = MUTS[n(2)];
        if (kind && mut) {
          const sl = this.slime('npc', kind);
          sl.mut = mut;
          sl.mutMs = n(3) || SNACK_MUT_MS;
          sl.mutUntil = this.now + sl.mutMs;
          this.addFx('npc', 'splat', sl.x, sl.y, 0, MUT_COLOR[mut]);
        }
        break;
      }
      case 'goox-mk':
        if (this.alive(me)) s.mark = { target: me, until: this.now + (n(1) || MARK_MS) };
        break;
      case 'goox-st':
        if (this.alive(me)) this.hold(me, n(1));
        break;
      case 'goox-rain':
        this.spawnRain('npc', n(1), n(2), n(3), true);
        break;
      case 'goox-home': {
        const kind = KINDS[n(1)];
        if (kind) {
          const sl = this.slime('npc', kind);
          if (sl.state === 'out' || sl.state === 'sit' || sl.state === 'back') this.goHome('npc', sl);
        }
        break;
      }
      case 'goox-shp':
        if (s.shield) s.shield.hp = n(1);
        break;
      case 'goox-sx':
        this.breakShield('npc');
        break;
      default:
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Slime Snack → mark: mark the target first, then every launched slime homes in (no aim needed).
  //   Slime Snack → mutation: feed a slime sitting out in the field (a still target) for a mutation.
  //   Sticky → Slammy: Sticky's slows set up a Frosty Slammy's shatter, so the queue puts Slammy
  //     first on a slowed target and Sticky first on a fresh one.
  //   Slippery Slide → recall: ride through slimes sitting out in the field to bring them straight
  //     home (and hand them the rider's mutation).
  //   Stocky → spits: Stocky goes out first against a shooter, to catch and return their shots.

  /** A slime of ours out in the field, standing still, that a treat could reach: its position. */
  npcFeedSpot(): Pt | null {
    const n = this.api.npc;
    for (const sl of this.sides.npc.slimes) {
      if (sl.state !== 'sit' || sl.mut || this.now > sl.sitUntil - 600) continue;
      if (Math.hypot(sl.x - n.x, sl.y - n.y) > SNACK_RANGE - 40) continue;
      return { x: sl.x, y: sl.y };
    }
    return null;
  }

  /** A slide aim that runs over two or more of our slimes out in the field, or null. */
  npcSlideAim(): Pt | null {
    const n = this.api.npc;
    const field = this.sides.npc.slimes.filter((sl) => sl.state === 'sit' || sl.state === 'back');
    if (field.length < 2) return null;
    const len = SLIDE_SPEED * SLIDE_MS / 1000;
    for (const a of field) {
      const ang = Math.atan2(a.y - n.y, a.x - n.x);
      const cx = Math.cos(ang);
      const cy = Math.sin(ang);
      const hits = field.filter((sl) => {
        const along = (sl.x - n.x) * cx + (sl.y - n.y) * cy;
        const off = Math.abs(-(sl.x - n.x) * cy + (sl.y - n.y) * cx);
        return along > 0 && along < len && off < SLIDE_PICK_R;
      }).length;
      if (hits >= 2) return { x: n.x + cx * 100, y: n.y + cy * 100 };
    }
    return null;
  }

  /** Put the right slime at the front of the queue for this target. */
  private npcOrderQueue(t: Fighter): void {
    const s = this.sides.npc;
    const slammy = this.slime('npc', 'slammy');
    const sticky = this.slime('npc', 'sticky');
    const stocky = this.slime('npc', 'stocky');
    const shooting = this.api.projectiles.getChildren().some((go) => this.hostile(go as Projectile, 'npc'));
    let first: SlimeKind | null = null;
    if (shooting && stocky.state === 'home') first = 'stocky';
    else if (this.isSlowed(t) && slammy.state === 'home') first = 'slammy';
    else if (!this.isSlowed(t) && sticky.state === 'home') first = 'sticky';
    if (!first || s.order[0] === first) return;
    s.order = [first, ...s.order.filter((k) => k !== first)];
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const s = this.sides.npc;
    const homeCount = s.slimes.filter((sl) => sl.state === 'home').length;
    this.npcOrderQueue(t);

    if (!b.skipSpecials) {
      if (b.dist < 420) { const c = cast(GOO_ID.rain, t.x, t.y); if (c) return c; }
      if (!s.shield && homeCount && (b.hpRatio < 0.6 || (b.dist < SHIELD_SLAM_R + 40 && this.nextHome('npc')?.kind === 'slammy'))) {
        const c = cast(GOO_ID.shield);
        if (c) return c;
      }
      // Fall Guy: a shield is worth having up whenever another slime can step in behind it.
      if (!s.shield && homeCount >= 2 && this.focus('npc', 'fallguy')) { const c = cast(GOO_ID.shield); if (c) return c; }
      const treatSpot = this.focus('npc', 'treatbag') ? this.npcFeedSpot() : null;
      if (treatSpot) { const c = cast(GOO_ID.snack, treatSpot.x, treatSpot.y); if (c) return c; }
      const slideAim = this.npcSlideAim();
      if (slideAim && homeCount && !s.slide) { const c = cast(GOO_ID.slide, slideAim.x, slideAim.y); if (c) return c; }
      if (!s.mark && homeCount >= 2 && b.dist < SNACK_RANGE - 40) { const c = cast(GOO_ID.snack, t.x, t.y); if (c) return c; }
      const feed = this.npcFeedSpot();
      if (feed && s.mark) { const c = cast(GOO_ID.snack, feed.x, feed.y); if (c) return c; }
      // Running low with the target on top of us: slide away on a slowing trail.
      if (b.hpRatio < 0.35 && b.dist < 120 && homeCount && !s.slide) {
        const a = Math.atan2(b.self.y - t.y, b.self.x - t.x);
        const c = cast(GOO_ID.slide, b.self.x + Math.cos(a) * 100, b.self.y + Math.sin(a) * 100);
        if (c) return c;
      }
    }
    // Keep at slime range.
    const want = 260;
    if (b.dist > want + 60) b.moveToward(t.x, t.y, want);
    if (homeCount && b.dist < LAUNCH_RANGE) return cast(GOO_ID.launch, b.aimX, b.aimY);
    return null;
  }
}
