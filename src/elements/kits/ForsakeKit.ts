import Phaser from 'phaser';
import { splashOf, type Fighter } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { FONT_DISPLAY } from '../../ui/Theme';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { forsakeElement } from '../forsake';
import { CIRCLES, HELL_MS, HellInput, HellRun, PIT_H, PIT_W, ROMAN } from './ForsakeHell';
import { FK, ForsakeAvatar, depthColor, drawCart, drawDynamite, drawHand, drawHole, drawOre, drawRail } from './ForsakeVisuals';

const BOTH: Owner[] = ['player', 'npc'];
type ColorFn = (base: number) => number;
type Slot = 'click' | 'e' | 'r' | 'f';

export const FORSAKE_ELEMENT_ID = 'forsake';
export const FORSAKE_ID = {
  click: 'forsake-drill',
  e: 'forsake-dynamite',
  r: 'forsake-predestination',
  f: 'forsake-crawl',
  q: 'forsake-own-making',
};

// ── Passive: Core of Hell ─────────────────────────────────────────────────────
const TILE = 32;
const MAX_DEPTH = 9;
/** Dig points to drop a tile one level. */
const DIG_PER_LEVEL = 10;
const ORE_CHANCE = 0.09;
const ORE_BONUS = 0.06;
const ORE_MAX = 5;
/** Pressure at the very bottom (depth 9); depth 1 has none. */
const PRESSURE_SLOW = 0.35;
const PRESSURE_WEAK = 0.25;

// ── Click: Infernal Drill ─────────────────────────────────────────────────────
const REV_MS = 1200;
const REV_SPEED = 0.8;
const DRILL_MIN = 400;
const DRILL_MAX = 2500;
const DRILL_SPEED = 0.7;
const DRILL_REACH = 58;
const DRILL_ARC = 0.6;
const DRILL_TICK = 120;
const DRILL_DMG = 3;
/** Dig points a second into the floor under you. */
const DRILL_DIG = 16;
const DRILL_CD = 350;
const TIP = 50;

// ── E: Dynamite ───────────────────────────────────────────────────────────────
const E_CD = 6000;
const STICK_FLIGHT = 1000;
const STICK_UP = 150;
const STICK_OFFSET = 80;
const BLAST_R = 85;
const BLAST_DMG = 16;
const BLAST_DIG = 28;
const BAT_R = 40;
const BAT_SPEED = 640;
const BAT_RANGE = 460;
const BAT_POWER = 0.6;
const POWER_MAX = 2.2;
const STICK_HIT_R = 22;

// ── R: Predestination ─────────────────────────────────────────────────────────
const R_CD = 11000;
const DRAW_MS = 2000;
const RAIL_MAX = 1400;
const RAIL_STEP = 22;
const CART_SPEED = 560;
const CART_HIT_R = 28;
const CART_SMASH = 10;
const CART_CRASH = 8;
const CART_CRASH_R = 55;
const LOADED_EVERY = 350;
const LOADED_R = 55;
const LOADED_DMG = 5;
const LOADED_DIG = 9;
const FINAL_R = 125;
const FINAL_DMG = 24;
const FINAL_DIG = 32;

// ── F: Crawl of Sins ──────────────────────────────────────────────────────────
const F_CD = 10000;
const HAND_BASE = 2;
const HAND_MAX = 7;
const SINS_PER_HAND = 3;
const SIN_MAX = 15;
const SIN_DECAY_MS = 2500;
const MISS_WINDOW = 800;
const HAND_DEEP = 3;
const HAND_SEARCH = 170;
const HAND_EMERGE = 320;
const HAND_LUNGE = 160;
const HAND_GRAB_R = 36;
const HAND_LIFE = 2400;
const HOLD_MS = 1800;
const HAND_DPS = 6;
const DRAG_SPEED = 110;
const DOUBLE_MS = 4000;

// ── Q: Hell of Your Own Making ────────────────────────────────────────────────
const Q_RISE = 480;
const SLAM_DMG = 25;
const SLAM_R = 140;
const HOLE_R = 100;
const HOLE_MS = 10000;
const HOLE_AFTER = 5;
const HELL_TICK = 0.25;

// Focuses
/** Powder Keg: the first hit off the drill splits a stick in three. */
const KEG_SPLIT = 2;
const KEG_SPLIT_POWER = 0.6;
const KEG_SPREAD = 0.4;
const KEG_DRILL_MAX = 1500;
/** Strip Mine: digs faster, and the drill bites harder the deeper you stand. */
const MINE_DIG = 1.6;
const MINE_PER_LEVEL = 0.1;
const MINE_BLAST = 0.6;
/** Damnation: a crowd of hands, and every one that has a grip burns. */
const DAMN_BASE = 4;
const DAMN_MAX = 9;
const DAMN_HOLD_MS = 2600;
const DAMN_GRIP_DPS = 4;
const DAMN_GRIPS = 5;
const DAMN_DRILL = 2;

interface Pt { x: number; y: number }
interface Stick {
  owner: Owner; x0: number; y0: number; lx: number; ly: number; born: number;
  mode: 'arc' | 'batted'; x: number; y: number; vx: number; vy: number; travelled: number; power: number; batAt: number; rot: number;
  /** Powder Keg: already split, or a piece of one. */
  split?: boolean;
}
interface Rail { pts: Pt[]; until: number; loaded: boolean; len: number; plan: Pt[] | null; shown: boolean }
interface Cart {
  owner: Owner; pts: Pt[]; cum: number[]; dist: number; loaded: boolean; nextBlast: number;
  hit: Set<Fighter>; carried: Set<Fighter>; x: number; y: number; ang: number;
}
interface Hand {
  owner: Owner; x: number; y: number; target: Fighter; born: number; weak: boolean;
  lx: number; ly: number; grabbed: boolean; until: number; hole: boolean;
}
interface Hold { owner: Owner; ox: number; oy: number; until: number; nextTick: number; weak: boolean; grips: number }
interface Hole { owner: Owner; x: number; y: number; born: number; until: number; closing: number }
interface HellStay { run: HellRun; owner: Owner; acc: number; hiddenHere: boolean; wasInvisible: boolean; harm: boolean; tick: number }
interface Side {
  readyAt: Record<Slot, number>;
  cdLen: Record<Slot, number>;
  rev: { start: number } | null;
  pendingCharge: number;
  drill: { until: number; nextTick: number; len: number } | null;
  rail: Rail | null;
  q: { start: number; x: number; y: number } | null;
  sins: number;
  lastSin: number;
  windows: { until: number; raw: number }[];
  ore: number;
  maxDug: number;
}
function makeSide(): Side {
  return {
    readyAt: { click: 0, e: 0, r: 0, f: 0 },
    cdLen: { click: DRILL_CD, e: E_CD, r: R_CD, f: F_CD },
    rev: null, pendingCharge: 0, drill: null, rail: null, q: null,
    sins: 0, lastSin: 0, windows: [], ore: 0, maxDug: 0,
  };
}
interface Fx { kind: 'blast' | 'ore' | 'slam' | 'spark' | 'crash'; owner: Owner; x: number; y: number; r: number; born: number; ms: number }

/**
 * Forsake (element id `forsake`) — a knight in black infernal armour with goat horns and a huge
 * dark drill.
 *
 * Core of Hell: with a Forsake in the match the arena floor is a grid of 32px tiles that dig down
 * 9 levels, redder and darker. Forsake's enemies standing in the deep are under pressure (slower,
 * weaker; `Fighter.forsakeOutgoingMult`, husks `forsakeSlowMult`). Ore sits in some tiles at some
 * depth; digging through it is a permanent damage boost for the match.
 *
 * Online: the Forsake's own sim decides every hit; both sims dig from the same casts (drill digs
 * under the replica's synced body), so the floor stays close. Hell runs on the victim's machine.
 * Relays, all `fsk-`: `rv` (revving), `dc:c` (drill charge, before the cast), `bat:x:y:a:p` (a
 * stick batted), `rl:L:x,y;…` (the rail as drawn), `cg` (the cart took you), `hg:x:y:ms:w` (a hand
 * grabbed you), `hl:c` (you fell into circle c), `sn:n` (sins).
 */
export class ForsakeKit implements KitModule {
  readonly id = FORSAKE_ELEMENT_ID;
  private api: KitArenaApi;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private gridGfx: Phaser.GameObjects.Graphics | null = null;
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private bodyGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private uiGfx: Phaser.GameObjects.Graphics | null = null;
  private hellGfx: Phaser.GameObjects.Graphics | null = null;
  private hellText: Phaser.GameObjects.Text | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  // The floor.
  private cols = 0;
  private rows = 0;
  private gx = 0;
  private gy = 0;
  private depth = new Uint8Array(0);
  private prog = new Float32Array(0);
  private ore = new Uint8Array(0);
  private gridDirty = false;
  private lastGridDraw = 0;
  private exposedOre: number[] = [];

  private sticks: Stick[] = [];
  private carts: Cart[] = [];
  private hands: Hand[] = [];
  private holds = new Map<Fighter, Hold>();
  private doubled = new Map<Fighter, number>();
  private holes: Hole[] = [];
  private hells = new Map<Fighter, HellStay>();
  private fx: Fx[] = [];
  private castHooks = new Map<Fighter, () => void>();
  private written = new Set<Fighter>();
  /** The local player riding a remote Forsake's cart (online). */
  private riding: Cart | null = null;
  private hellClick = false;
  private t = 0;

  constructor(api: KitArenaApi) {
    this.api = api;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }
  private col(owner: Owner): ColorFn { return (base) => this.api.color(owner, base); }

  private focus(owner: Owner, name: 'keg' | 'mine' | 'damnation'): boolean {
    return this.api.hasFocus(owner, `forsake-${name}`);
  }
  private drillDmg(owner: Owner): number {
    if (this.focus(owner, 'damnation')) return DAMN_DRILL;
    if (!this.focus(owner, 'mine')) return DRILL_DMG;
    const f = this.fighter(owner);
    return DRILL_DMG * (1 + MINE_PER_LEVEL * this.depthAt(f.x, f.y));
  }
  private holdMs(owner: Owner): number { return this.focus(owner, 'damnation') ? DAMN_HOLD_MS : HOLD_MS; }

  isForsake(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === FORSAKE_ELEMENT_ID : this.api.npcElementId === FORSAKE_ELEMENT_ID;
  }

  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f) && !f.forsakeHell);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private avatar(owner: Owner): ForsakeAvatar | null {
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    return av instanceof ForsakeAvatar ? av : null;
  }

  private gesture(owner: Owner, g: 'punch' | 'dash' | 'slam' | 'raise' | 'sweep' | 'flex', ang?: number, ms?: number): void {
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    av?.play(g, ang, ms);
  }

  private aimPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }
  private aimAngle(owner: Owner): number {
    const f = this.fighter(owner);
    const p = this.aimPoint(owner);
    return Math.atan2(p.y - f.y, p.x - f.x);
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

  private addFx(kind: Fx['kind'], owner: Owner, x: number, y: number, r: number, ms: number): void {
    this.fx.push({ kind, owner, x, y, r, born: this.now, ms });
  }

  private shake(owner: Owner, ms: number, k: number): void {
    if (owner === 'player' || !this.online) this.api.scene.cameras.main.shake(ms, k);
  }

  private moveBody(f: Fighter, x: number, y: number): void {
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    if (body?.enable) body.reset(x, y);
    else f.setPosition(x, y);
  }

  // ── The floor ──────────────────────────────────────────────────────────────

  private ensureGrid(): void {
    if (this.cols) return;
    const b = this.api.bounds;
    this.gx = b.left;
    this.gy = b.top;
    this.cols = Math.max(1, Math.ceil(b.width / TILE));
    this.rows = Math.max(1, Math.ceil(b.height / TILE));
    const n = this.cols * this.rows;
    this.depth = new Uint8Array(n);
    this.prog = new Float32Array(n);
    this.ore = new Uint8Array(n);
    // Ore is laid mirror-symmetric, so both machines of an online match see the same seams.
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const mc = Math.min(c, this.cols - 1 - c);
        const h = this.hash(mc, r);
        if (h < ORE_CHANCE) this.ore[r * this.cols + c] = 1 + Math.floor(this.hash(r, mc + 91) * 7);
      }
    }
    this.gridDirty = true;
  }

  private hash(a: number, b: number): number {
    let h = (a * 374761393 + b * 668265263 + 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return ((h >>> 0) % 100000) / 100000;
  }

  private tileAt(x: number, y: number): number {
    if (!this.cols) return -1;
    const c = Math.floor((x - this.gx) / TILE), r = Math.floor((y - this.gy) / TILE);
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return -1;
    return r * this.cols + c;
  }

  depthAt(x: number, y: number): number {
    const i = this.tileAt(x, y);
    return i < 0 ? 0 : this.depth[i];
  }

  private tileCenter(i: number): Pt {
    return { x: this.gx + (i % this.cols) * TILE + TILE / 2, y: this.gy + Math.floor(i / this.cols) * TILE + TILE / 2 };
  }

  /** Dig `amount` points into every tile whose centre is within `r` (falling off to half at the edge). */
  private dig(x: number, y: number, r: number, amount: number, owner: Owner | null): void {
    this.ensureGrid();
    const reach = r + TILE * 0.5;
    const c0 = Math.max(0, Math.floor((x - reach - this.gx) / TILE)), c1 = Math.min(this.cols - 1, Math.floor((x + reach - this.gx) / TILE));
    const r0 = Math.max(0, Math.floor((y - reach - this.gy) / TILE)), r1 = Math.min(this.rows - 1, Math.floor((y + reach - this.gy) / TILE));
    for (let rr = r0; rr <= r1; rr++) {
      for (let cc = c0; cc <= c1; cc++) {
        const i = rr * this.cols + cc;
        const cx = this.gx + cc * TILE + TILE / 2, cy = this.gy + rr * TILE + TILE / 2;
        const d = Math.hypot(cx - x, cy - y);
        if (d > reach) continue;
        if (this.depth[i] >= MAX_DEPTH) continue;
        this.prog[i] += amount * (1 - 0.5 * (d / reach));
        while (this.prog[i] >= DIG_PER_LEVEL && this.depth[i] < MAX_DEPTH) {
          this.prog[i] -= DIG_PER_LEVEL;
          this.depth[i]++;
          this.gridDirty = true;
          // Through a seam of ore.
          if (this.ore[i] && this.depth[i] - 1 === this.ore[i]) {
            this.ore[i] = 0;
            if (owner) this.mineOre(owner, cx, cy);
          }
          if (owner) {
            const s = this.side(owner);
            if (this.depth[i] > s.maxDug) {
              s.maxDug = this.depth[i];
              if (owner === 'player' && s.maxDug >= 2) this.sfx(owner, 'quake', cx, 0.6 + s.maxDug * 0.05, 0.35);
            }
          }
        }
      }
    }
  }

  private mineOre(owner: Owner, x: number, y: number): void {
    const s = this.side(owner);
    if (!this.isForsake(owner)) return;
    if (s.ore < ORE_MAX) s.ore++;
    this.addFx('ore', owner, x, y, 30, 500);
    this.sfx(owner, 'shard-gain', x, 1.1, 0.6);
  }

  /** Pressure on a body standing at depth d: 0 at depth 1, 1 at the bottom. */
  private pressure(f: Fighter): number {
    const d = this.depthAt(f.x, f.y);
    let p = Phaser.Math.Clamp((d - 1) / (MAX_DEPTH - 1), 0, 1);
    if (this.now < (this.doubled.get(f) ?? 0)) p *= 2;
    return p;
  }

  /** Is `f` an enemy of some Forsake on the field? */
  private underForsake(f: Fighter): boolean {
    for (const o of BOTH) {
      if (!this.isForsake(o)) continue;
      const list = o === 'player' ? this.api.enemies : this.api.player.bodies();
      if (list.includes(f)) return true;
    }
    return false;
  }

  private pressureSlow(f: Fighter): number {
    return Math.max(0.3, 1 - PRESSURE_SLOW * this.pressure(f));
  }

  /** Write pressure + holds onto bodies: outgoing everywhere, the move slow on husks. */
  private writeBodies(): void {
    const next = new Set<Fighter>();
    const duel = (f: Fighter): boolean => f === this.api.player || f === this.api.npc;
    const pool = new Set<Fighter>([this.api.player, this.api.npc, ...this.api.enemies].filter((f) => !!f));
    for (const f of pool) {
      if (!f.active || !this.underForsake(f)) continue;
      const p = this.pressure(f);
      const held = this.holds.has(f);
      if (p <= 0 && !held) continue;
      f.forsakeOutgoingMult = Math.max(0.5, 1 - PRESSURE_WEAK * p);
      if (!duel(f) && this.owns(f)) f.forsakeSlowMult = held ? 0.05 : this.pressureSlow(f);
      next.add(f);
    }
    for (const f of this.written) {
      if (next.has(f)) continue;
      f.forsakeOutgoingMult = 1;
      f.forsakeSlowMult = 1;
    }
    this.written = next;
  }

  // ── Damage ─────────────────────────────────────────────────────────────────

  private oreMult(owner: Owner): number { return 1 + ORE_BONUS * this.side(owner).ore; }

  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, aoe = false, dot = false): number {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0 || t.forsakeHell) return 0;
    const dmg = Math.max(1, Math.round(base * this.oreMult(owner)));
    t.lastDamageOwner = owner;
    t.lastIncomingDamage = 0;
    t.takeDamage(dmg, { source: this.fighter(owner), sourceX: x, sourceY: y, aoe, dot });
    return Math.max(0, t.lastIncomingDamage);
  }

  /** A blast: hurts, digs, shakes. Damage only on the owner's sim; the dig on both. */
  private blast(owner: Owner, x: number, y: number, r: number, dmg: number, digPts: number, skip?: Set<Fighter>, halfOn?: Set<Fighter>): void {
    // The blast itself, with the owner's splash charms; the crater it digs stays the base size.
    const hitR = splashOf(this.fighter(owner), r);
    if (this.simulates(owner)) {
      for (const t of this.targetsOf(owner)) {
        if (skip?.has(t)) continue;
        if (Math.hypot(t.x - x, t.y - y) > hitR + this.bodyR(t) * 0.5) continue;
        this.hurt(owner, t, halfOn?.has(t) ? dmg * 0.5 : dmg, x, y, true);
      }
      this.api.notifyAoe(x, y, hitR, owner, dmg);
    }
    this.dig(x, y, r * 0.8, digPts, owner);
    this.addFx('blast', owner, x, y, hitR, 520);
    this.sfx(owner, r > 100 ? 'explosion-large' : r > 70 ? 'explosion-medium' : 'explosion-small', x, 1, 0.75);
    this.shake(owner, r > 100 ? 320 : 160, r > 100 ? 0.012 : 0.006);
    const av = this.avatar(owner);
    if (av && Math.hypot(this.fighter(owner).x - x, this.fighter(owner).y - y) < 140) av.punch = 1;
  }

  // ── Cooldowns ──────────────────────────────────────────────────────────────

  private ready(owner: Owner, slot: Slot): boolean { return this.now >= this.side(owner).readyAt[slot]; }
  private spend(owner: Owner, slot: Slot, ms: number, from = this.now): void {
    const s = this.side(owner);
    ms *= this.fighter(owner).focusCooldown?.(FORSAKE_ID[slot]) ?? 1;
    s.readyAt[slot] = from + ms;
    s.cdLen[slot] = Math.max(1, from + ms - this.now);
  }

  private busy(owner: Owner): boolean {
    const s = this.side(owner);
    return !!s.q || !!s.rail || !!s.drill;
  }

  // ── Sins (missed attacks) ──────────────────────────────────────────────────

  private hookCasts(): void {
    for (const owner of BOTH) {
      if (!this.isForsake(owner) || !this.simulates(owner)) continue;
      const foes = owner === 'player' ? this.api.enemies : [this.api.player];
      for (const e of foes) {
        if (!e || this.castHooks.has(e)) continue;
        const fn = (): void => this.onEnemyCast(e);
        e.on('cast', fn);
        this.castHooks.set(e, fn);
      }
    }
  }

  private onEnemyCast(e: Fighter): void {
    for (const owner of BOTH) {
      if (!this.isForsake(owner) || !this.simulates(owner)) continue;
      const foes = owner === 'player' ? this.api.enemies : [this.api.player];
      if (!foes.includes(e)) continue;
      const me = this.fighter(owner);
      if (!this.alive(me)) continue;
      this.side(owner).windows.push({ until: this.now + MISS_WINDOW, raw: me.rawDamageTaken });
    }
  }

  private tickSins(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!this.isForsake(owner)) { s.sins = 0; s.windows = []; continue; }
      if (!this.simulates(owner)) continue;
      const me = this.fighter(owner);
      const before = Math.floor(s.sins);
      const raw = me?.rawDamageTaken ?? 0;
      s.windows = s.windows.filter((w) => {
        if (raw > w.raw + 0.01) return false; // it landed
        if (now < w.until) return true;
        s.sins = Math.min(SIN_MAX, s.sins + 1);
        s.lastSin = now;
        return false;
      });
      if (s.sins > 0 && now - s.lastSin > SIN_DECAY_MS) { s.sins = Math.max(0, s.sins - 1); s.lastSin = now; }
      if (owner === 'player' && Math.floor(s.sins) !== before) this.send(`fsk-sn:${Math.floor(s.sins)}`);
    }
  }

  private handsFor(owner: Owner): number {
    const damn = this.focus(owner, 'damnation');
    return Math.min(damn ? DAMN_MAX : HAND_MAX, (damn ? DAMN_BASE : HAND_BASE) + Math.floor(this.side(owner).sins / SINS_PER_HAND));
  }

  // ── Click: Infernal Drill ──────────────────────────────────────────────────

  clickReady(owner: Owner): boolean {
    const s = this.side(owner);
    return !s.q && !s.rail && !s.drill && !s.rev && this.ready(owner, 'click');
  }

  startRev(owner: Owner): void {
    this.side(owner).rev = { start: this.now };
    this.sfx(owner, 'engine', this.fighter(owner).x, 1.4, 0.35);
    if (owner === 'player') this.send('fsk-rv');
  }

  revOf(owner: Owner): number {
    const r = this.side(owner).rev;
    return r ? Phaser.Math.Clamp((this.now - r.start) / REV_MS, 0, 1) : 0;
  }

  /** Let go of the rev: the charge is remembered (the replica hears it first), then cast. */
  releaseRev(owner: Owner): number {
    const s = this.side(owner);
    const c = this.revOf(owner);
    s.rev = null;
    s.pendingCharge = c;
    if (owner === 'player') this.send(`fsk-dc:${c.toFixed(2)}`);
    return c;
  }

  doClick(owner: Owner, _tx: number, _ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.rev = null;
    if (!this.alive(f) || s.q || s.rail || s.drill) return;
    if (this.simulates(owner) && !this.ready(owner, 'click')) return;
    const c = s.pendingCharge;
    s.pendingCharge = 0;
    const len = DRILL_MIN + ((this.focus(owner, 'keg') ? KEG_DRILL_MAX : DRILL_MAX) - DRILL_MIN) * c;
    s.drill = { until: this.now + len, nextTick: this.now, len };
    this.spend(owner, 'click', DRILL_CD, this.now + len);
    this.gesture(owner, 'punch', this.aimAngle(owner), 200);
    this.sfx(owner, 'engine', f.x, 0.9, 0.55);
    this.sfx(owner, 'burrow', f.x, 1, 0.45);
  }

  private drillTip(owner: Owner): Pt {
    const f = this.fighter(owner);
    const a = this.aimAngle(owner);
    return { x: f.x + Math.cos(a) * TIP, y: f.y + Math.sin(a) * TIP };
  }

  private tickDrills(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.drill) continue;
      const f = this.fighter(owner);
      if (!this.isForsake(owner) || !this.alive(f) || now >= s.drill.until) { s.drill = null; continue; }
      // The ground under you gives way.
      this.dig(f.x, f.y, 16, DRILL_DIG * (this.focus(owner, 'mine') ? MINE_DIG : 1) * dt, owner);
      if (now < s.drill.nextTick) continue;
      s.drill.nextTick = now + DRILL_TICK;
      if (Math.random() < 0.4) this.sfx(owner, 'gear-turn', f.x, 1.6, 0.2);
      if (!this.simulates(owner)) continue;
      const ang = this.aimAngle(owner);
      for (const t of this.targetsOf(owner)) {
        const d = Math.hypot(t.x - f.x, t.y - f.y);
        if (d > DRILL_REACH + this.bodyR(t) + this.bodyR(f) * 0.5) continue;
        const da = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - f.y, t.x - f.x) - ang));
        if (da > DRILL_ARC && d > this.bodyR(t) + 8) continue;
        this.hurt(owner, t, this.drillDmg(owner), f.x, f.y);
        if (Math.random() < 0.5) this.addFx('spark', owner, t.x - Math.cos(ang) * 12, t.y - Math.sin(ang) * 12, 12, 180);
        if (Math.random() < 0.35) this.sfx(owner, 'hit-light', t.x, 1.5, 0.3);
      }
    }
  }

  // ── E: Dynamite ────────────────────────────────────────────────────────────

  eReady(owner: Owner): boolean {
    const s = this.side(owner);
    return !s.q && this.ready(owner, 'e');
  }

  doE(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || s.q) return;
    if (this.simulates(owner) && !this.ready(owner, 'e')) return;
    this.spend(owner, 'e', E_CD);
    // Thrown while a rail is going down: into the cart it goes.
    if (s.rail) {
      s.rail.loaded = true;
      this.addFx('spark', owner, f.x, f.y - 20, 20, 300);
      this.sfx(owner, 'grenade-throw', f.x, 0.8, 0.5);
      return;
    }
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const p = this.clamp(f.x + Math.cos(ang) * STICK_OFFSET, f.y + Math.sin(ang) * STICK_OFFSET, 16);
    this.sticks.push({
      owner, x0: f.x, y0: f.y, lx: p.x, ly: p.y, born: this.now, mode: 'arc',
      x: f.x, y: f.y, vx: 0, vy: 0, travelled: 0, power: 1, batAt: -99999, rot: 0,
    });
    this.gesture(owner, 'raise', ang, 260);
    this.sfx(owner, 'grenade-throw', f.x, 1, 0.6);
  }

  /** The stick's height off the floor (arc only). */
  private stickH(st: Stick): number {
    if (st.mode !== 'arc') return 14;
    const p = Phaser.Math.Clamp((this.now - st.born) / STICK_FLIGHT, 0, 1);
    return Math.sin(Math.PI * p) * STICK_UP;
  }

  private canBat(owner: Owner): boolean {
    const s = this.side(owner);
    return !!s.rev || !!s.drill;
  }

  private bat(st: Stick, ang: number, power: number): void {
    st.mode = 'batted';
    st.vx = Math.cos(ang) * BAT_SPEED;
    st.vy = Math.sin(ang) * BAT_SPEED;
    st.travelled = 0;
    st.power = power;
    st.batAt = this.now;
    if (!st.split && this.focus(st.owner, 'keg')) {
      st.split = true;
      for (let k = 0; k < KEG_SPLIT; k++) {
        const a = ang + (k ? KEG_SPREAD : -KEG_SPREAD);
        this.sticks.push({ ...st, vx: Math.cos(a) * BAT_SPEED, vy: Math.sin(a) * BAT_SPEED, power: KEG_SPLIT_POWER });
      }
    }
    this.addFx('spark', st.owner, st.x, st.y, 22, 260);
    this.sfx(st.owner, 'clang', st.x, 0.8, 0.8);
    this.sfx(st.owner, 'whoosh', st.x, 0.8, 0.5);
  }

  private tickSticks(dt: number): void {
    const now = this.now;
    for (let i = this.sticks.length - 1; i >= 0; i--) {
      const st = this.sticks[i];
      st.rot += dt * (st.mode === 'arc' ? 8 : 22);
      if (st.mode === 'arc') {
        const p = Phaser.Math.Clamp((now - st.born) / STICK_FLIGHT, 0, 1);
        st.x = st.x0 + (st.lx - st.x0) * p;
        st.y = st.y0 + (st.ly - st.y0) * p;
      } else {
        st.x += st.vx * dt;
        st.y += st.vy * dt;
        st.travelled += BAT_SPEED * dt;
      }
      // A revving drill whacks it toward the cursor (the owner's sim decides; relayed).
      const f = this.fighter(st.owner);
      if (this.simulates(st.owner) && this.alive(f) && this.canBat(st.owner) && now - st.batAt > 260
          && (st.mode === 'batted' || now - st.born > STICK_FLIGHT * 0.35)) {
        const tip = this.drillTip(st.owner);
        if (Math.hypot(tip.x - st.x, tip.y - st.y) < BAT_R && this.stickH(st) < 90) {
          const a = this.aimAngle(st.owner);
          const pw = Math.min(POWER_MAX, st.power + BAT_POWER);
          this.bat(st, a, pw);
          if (st.owner === 'player') this.send(`fsk-bat:${Math.round(this.mx(st.x))}:${Math.round(st.y)}:${(Math.PI - a).toFixed(3)}:${pw.toFixed(2)}`);
        }
      }
      let boom = false;
      if (st.mode === 'arc') boom = now - st.born >= STICK_FLIGHT;
      else {
        const b = this.api.bounds;
        boom = st.travelled >= BAT_RANGE || st.x < b.left + 6 || st.x > b.right - 6 || st.y < b.top + 6 || st.y > b.bottom - 6;
        if (!boom && this.simulates(st.owner)) boom = this.targetsOf(st.owner).some((t) => Math.hypot(t.x - st.x, t.y - st.y) < STICK_HIT_R + this.bodyR(t));
      }
      if (boom) {
        this.sticks.splice(i, 1);
        const p = this.clamp(st.x, st.y, 4);
        const k = st.power;
        this.blast(st.owner, p.x, p.y, BLAST_R * (1 + (k - 1) * 0.5), BLAST_DMG * k * (this.focus(st.owner, 'mine') ? MINE_BLAST : 1), BLAST_DIG * k);
      }
    }
  }

  // ── R: Predestination ──────────────────────────────────────────────────────

  rReady(owner: Owner): boolean {
    const s = this.side(owner);
    return !this.busy(owner) && !s.rev && this.ready(owner, 'r');
  }

  doR(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || this.busy(owner)) return;
    if (this.simulates(owner) && !this.ready(owner, 'r')) return;
    this.spend(owner, 'r', R_CD);
    const start = owner === 'player' ? this.clamp(this.api.pointer.worldX, this.api.pointer.worldY, 16) : { x: f.x, y: f.y };
    s.rail = { pts: [start], until: this.now + DRAW_MS, loaded: false, len: 0, plan: owner === 'npc' && this.simulates(owner) ? this.planRail() : null, shown: this.simulates(owner) };
    this.gesture(owner, 'sweep', this.aimAngle(owner));
    this.sfx(owner, 'anvil', f.x, 1.2, 0.4);
  }

  /** The bot's track: from beside itself, through where the target is going, and on past it. */
  private planRail(): Pt[] {
    const f = this.fighter('npc');
    const tg = this.nearest(this.targetsOf('npc'), f.x, f.y);
    if (!tg) return [{ x: f.x, y: f.y }, this.clamp(f.x + 300, f.y)];
    const body = tg.body as Phaser.Physics.Arcade.Body | null;
    const lead = { x: tg.x + (body?.velocity.x ?? 0) * 0.5, y: tg.y + (body?.velocity.y ?? 0) * 0.5 };
    const a = Math.atan2(lead.y - f.y, lead.x - f.x);
    const bend = (Math.random() - 0.5) * 0.8;
    const pts: Pt[] = [];
    const start = { x: f.x - Math.cos(a) * 30, y: f.y - Math.sin(a) * 30 };
    const total = Math.hypot(lead.x - start.x, lead.y - start.y) + 260;
    for (let d = 0; d <= total; d += RAIL_STEP) {
      const u = d / total;
      const ang = a + bend * Math.sin(Math.PI * u);
      const prev = pts.length ? pts[pts.length - 1] : start;
      const p = pts.length ? { x: prev.x + Math.cos(ang) * RAIL_STEP, y: prev.y + Math.sin(ang) * RAIL_STEP } : start;
      pts.push(this.clamp(p.x, p.y, 16));
    }
    return pts;
  }

  private tickRails(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const r = s.rail;
      if (!r) continue;
      if (!this.isForsake(owner) || !this.alive(this.fighter(owner))) { s.rail = null; continue; }
      if (this.simulates(owner)) {
        const last = r.pts[r.pts.length - 1];
        let next: Pt | null = null;
        if (owner === 'player') next = this.clamp(this.api.pointer.worldX, this.api.pointer.worldY, 16);
        else if (r.plan) {
          const want = Math.ceil(r.plan.length * Phaser.Math.Clamp(1 - (r.until - now) / DRAW_MS, 0, 1));
          if (r.pts.length < want) next = r.plan[r.pts.length];
        }
        if (next && r.len < RAIL_MAX) {
          const d = Math.hypot(next.x - last.x, next.y - last.y);
          if (d >= RAIL_STEP) {
            // Long mouse jumps are filled in, so the track has no gaps.
            const steps = Math.ceil(d / RAIL_STEP);
            for (let k = 1; k <= steps && r.len < RAIL_MAX; k++) {
              r.pts.push({ x: last.x + (next.x - last.x) * (k / steps), y: last.y + (next.y - last.y) * (k / steps) });
              r.len += d / steps;
            }
          }
        }
        if (now >= r.until) {
          if (r.pts.length < 2) {
            const f = this.fighter(owner);
            const a = this.aimAngle(owner);
            r.pts.push(this.clamp(r.pts[0].x + Math.cos(a) * 200, r.pts[0].y + Math.sin(a) * 200, 16));
            void f;
          }
          s.rail = null;
          this.launchCart(owner, r.pts, r.loaded);
          if (owner === 'player') {
            const step = Math.max(1, Math.ceil(r.pts.length / 40));
            const thin = r.pts.filter((_, i) => i % step === 0 || i === r.pts.length - 1);
            this.send(`fsk-rl:${r.loaded ? 1 : 0}:${thin.map((p) => `${Math.round(this.mx(p.x))},${Math.round(p.y)}`).join(';')}`);
          }
        }
      } else if (now > r.until + 900) {
        s.rail = null; // the relay never came
      }
    }
  }

  private launchCart(owner: Owner, pts: Pt[], loaded: boolean): void {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    this.carts.push({
      owner, pts, cum, dist: 0, loaded, nextBlast: this.now + LOADED_EVERY,
      hit: new Set(), carried: new Set(), x: pts[0].x, y: pts[0].y, ang: 0,
    });
    this.sfx(owner, 'train-horn', pts[0].x, 1.1, 0.5);
  }

  private cartAt(c: Cart, dist: number): { x: number; y: number; ang: number } {
    const { pts, cum } = c;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < dist) i++;
    const a = pts[i - 1], b = pts[i];
    const seg = Math.max(0.001, cum[i] - cum[i - 1]);
    const u = Phaser.Math.Clamp((dist - cum[i - 1]) / seg, 0, 1);
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, ang: Math.atan2(b.y - a.y, b.x - a.x) };
  }

  private tickCarts(dt: number): void {
    const now = this.now;
    for (let i = this.carts.length - 1; i >= 0; i--) {
      const c = this.carts[i];
      c.dist += CART_SPEED * dt;
      const total = c.cum[c.cum.length - 1];
      const p = this.cartAt(c, Math.min(c.dist, total));
      c.x = p.x; c.y = p.y; c.ang = p.ang;
      if (Math.random() < 0.2) this.sfx(c.owner, 'gear-turn', c.x, 0.7, 0.15);
      if (this.simulates(c.owner)) {
        for (const t of this.targetsOf(c.owner)) {
          if (c.hit.has(t)) continue;
          if (Math.hypot(t.x - c.x, t.y - c.y) > CART_HIT_R + this.bodyR(t)) continue;
          c.hit.add(t);
          c.carried.add(t);
          this.hurt(c.owner, t, CART_SMASH, c.x, c.y);
          this.addFx('crash', c.owner, t.x, t.y, 26, 300);
          this.sfx(c.owner, 'hit-heavy', t.x, 0.8, 0.7);
          if (c.owner === 'player' && t === this.api.npc) this.send('fsk-cg');
        }
      }
      // Carry the passengers (where this machine owns the body).
      for (const t of c.carried) {
        if (!this.alive(t) || t.forsakeHell) { c.carried.delete(t); continue; }
        if (this.owns(t)) this.moveBody(t, c.x, c.y);
      }
      if (c.loaded && now >= c.nextBlast && c.dist < total) {
        c.nextBlast = now + LOADED_EVERY;
        this.blast(c.owner, c.x, c.y, LOADED_R, LOADED_DMG, LOADED_DIG, undefined, c.carried);
      }
      if (c.dist >= total) {
        this.carts.splice(i, 1);
        if (this.riding === c) this.riding = null;
        if (c.loaded) this.blast(c.owner, c.x, c.y, FINAL_R, FINAL_DMG, FINAL_DIG);
        else {
          this.blast(c.owner, c.x, c.y, CART_CRASH_R, CART_CRASH, 8);
        }
      }
    }
  }

  // ── F: Crawl of Sins ───────────────────────────────────────────────────────

  fReady(owner: Owner): boolean {
    return !this.busy(owner) && !this.side(owner).rev && this.ready(owner, 'f');
  }

  /** The deepest dug tiles within reach of a point, deepest first. */
  private deepTilesNear(x: number, y: number, r: number, minDepth: number): number[] {
    if (!this.cols) return [];
    const out: number[] = [];
    const c0 = Math.max(0, Math.floor((x - r - this.gx) / TILE)), c1 = Math.min(this.cols - 1, Math.floor((x + r - this.gx) / TILE));
    const r0 = Math.max(0, Math.floor((y - r - this.gy) / TILE)), r1 = Math.min(this.rows - 1, Math.floor((y + r - this.gy) / TILE));
    for (let rr = r0; rr <= r1; rr++) {
      for (let cc = c0; cc <= c1; cc++) {
        const i = rr * this.cols + cc;
        if (this.depth[i] < minDepth) continue;
        const p = this.tileCenter(i);
        if (Math.hypot(p.x - x, p.y - y) <= r) out.push(i);
      }
    }
    return out.sort((a, b) => this.depth[b] - this.depth[a]);
  }

  private openHole(owner: Owner): Hole | null {
    return this.holes.find((h) => h.owner === owner && !h.closing) ?? null;
  }

  doF(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || this.busy(owner)) return;
    if (this.simulates(owner) && !this.ready(owner, 'f')) return;
    this.spend(owner, 'f', F_CD);
    this.ensureGrid();
    const n = this.handsFor(owner);
    const targets = this.targetsOf(owner).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y));
    if (!targets.length) {
      this.sfx(owner, 'torment', f.x, 1, 0.4);
      return;
    }
    const used = new Set<number>();
    const hole = this.openHole(owner);
    for (let k = 0; k < n; k++) {
      const t = targets[k % Math.min(targets.length, 3)];
      let x = 0, y = 0, weak = false, fromHole = false;
      if (hole && Math.hypot(t.x - hole.x, t.y - hole.y) < HOLE_R + HAND_SEARCH) {
        // With the way down open, they reach up out of the hole's rim to drag the enemy in.
        const a = Math.atan2(t.y - hole.y, t.x - hole.x) + (k - (n - 1) / 2) * 0.35;
        x = hole.x + Math.cos(a) * HOLE_R * 0.85;
        y = hole.y + Math.sin(a) * HOLE_R * 0.85;
        fromHole = true;
      } else {
        const deep = this.deepTilesNear(t.x, t.y, HAND_SEARCH, HAND_DEEP).filter((i) => !used.has(i));
        if (deep.length) {
          const i = deep[Math.min(deep.length - 1, Math.floor(Math.random() * Math.min(3, deep.length)))];
          used.add(i);
          const p = this.tileCenter(i);
          x = p.x + (Math.random() - 0.5) * 10; y = p.y + (Math.random() - 0.5) * 10;
        } else {
          // Nothing dug deep enough: they claw up out of the ground the enemy stands on, weaker.
          const a = Math.random() * TAU;
          x = t.x + Math.cos(a) * 40; y = t.y + Math.sin(a) * 40;
          weak = true;
        }
      }
      const p = this.clamp(x, y, 10);
      this.hands.push({ owner, x: p.x, y: p.y, target: t, born: this.now + k * 70, weak, lx: t.x, ly: t.y, grabbed: false, until: 0, hole: fromHole });
    }
    this.gesture(owner, 'slam');
    this.sfx(owner, 'torment', f.x, 0.8, 0.6);
    this.sfx(owner, 'ghost-wail', f.x, 0.7, 0.35);
  }

  private tickHands(): void {
    const now = this.now;
    for (let i = this.hands.length - 1; i >= 0; i--) {
      const h = this.hands[i];
      const age = now - h.born;
      if (age < 0) continue;
      if (age > HAND_LIFE || (h.grabbed && now > h.until)) { this.hands.splice(i, 1); continue; }
      if (age < HAND_EMERGE) {
        // Tracking: the lunge goes where the enemy is when it comes.
        if (this.alive(h.target)) { h.lx = h.target.x; h.ly = h.target.y; }
        const d = Math.hypot(h.lx - h.x, h.ly - h.y);
        const reach = HAND_SEARCH + 30;
        if (d > reach) { h.lx = h.x + (h.lx - h.x) * (reach / d); h.ly = h.y + (h.ly - h.y) * (reach / d); }
        continue;
      }
      if (h.grabbed || age < HAND_EMERGE + HAND_LUNGE) continue;
      if (h.until === 0) {
        h.until = -1; // resolved
        const t = h.target;
        if (this.simulates(h.owner) && this.alive(t) && !t.forsakeHell && Math.hypot(t.x - h.lx, t.y - h.ly) < HAND_GRAB_R + this.bodyR(t) * 0.5) {
          const ms = this.holdMs(h.owner) * (h.weak ? 0.5 : 1);
          h.grabbed = true;
          h.until = now + ms;
          this.grab(h.owner, t, h.x, h.y, ms, h.weak);
          if (h.owner === 'player' && t === this.api.npc) this.send(`fsk-hg:${Math.round(this.mx(h.x))}:${Math.round(h.y)}:${ms}:${h.weak ? 1 : 0}`);
        } else if (!this.simulates(h.owner)) {
          h.until = now + 500;
        }
      }
    }
  }

  private grab(owner: Owner, t: Fighter, ox: number, oy: number, ms: number, weak: boolean): void {
    const cur = this.holds.get(t);
    this.holds.set(t, { owner, ox, oy, until: Math.max(cur?.until ?? 0, this.now + ms), nextTick: this.now, weak, grips: Math.min(DAMN_GRIPS, (cur?.grips ?? 0) + 1) });
    this.doubled.set(t, Math.max(this.doubled.get(t) ?? 0, this.now + DOUBLE_MS));
    this.sfx(owner, 'grapple', t.x, 0.8, 0.6);
    this.addFx('crash', owner, t.x, t.y, 24, 280);
  }

  private tickHolds(dt: number): void {
    const now = this.now;
    for (const [f, h] of this.holds) {
      if (now >= h.until || !this.alive(f) || f.forsakeHell) { this.holds.delete(f); continue; }
      // Dragged down into the deep (the body's own machine moves it).
      if (this.owns(f) && f !== this.api.player) {
        const d = Math.hypot(h.ox - f.x, h.oy - f.y);
        if (d > 4) {
          const step = Math.min(d, DRAG_SPEED * dt);
          this.moveBody(f, f.x + ((h.ox - f.x) / d) * step, f.y + ((h.oy - f.y) / d) * step);
        }
      }
      if (now >= h.nextTick) {
        h.nextTick = now + 250;
        const dps = HAND_DPS + (this.focus(h.owner, 'damnation') ? DAMN_GRIP_DPS * (h.grips - 1) : 0);
        this.hurt(h.owner, f, dps * 0.25 * (h.weak ? 0.5 : 1), h.ox, h.oy, false, true);
      }
    }
    for (const [f, u] of this.doubled) if (now >= u || !f.active) this.doubled.delete(f);
  }

  // ── Q: Hell of Your Own Making ─────────────────────────────────────────────

  qReady(owner: Owner): boolean {
    const s = this.side(owner);
    if (s.q || s.rail || this.openHole(owner)) return false;
    return this.fighter(owner).getCooldownRatio(FORSAKE_ID.q) >= 1;
  }

  /** The middle of the arena (in an Invasion, of the room on screen). */
  private center(): Pt {
    if (this.api.isInvasion) {
      const cam = this.api.scene.cameras.main;
      return this.clamp(cam.scrollX + this.api.width / 2, cam.scrollY + this.api.height / 2, HOLE_R);
    }
    const b = this.api.bounds;
    return { x: b.centerX, y: b.centerY };
  }

  doQ(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || s.q) return;
    s.rev = null;
    s.drill = null;
    const c = this.center();
    s.q = { start: this.now, x: c.x, y: c.y };
    // Up into the air over the middle of the arena.
    if (this.owns(f)) this.moveBody(f, c.x, c.y);
    this.addFx('crash', owner, f.x, f.y, 30, 300);
    this.gesture(owner, 'raise');
    this.sfx(owner, 'teleport', c.x, 0.7, 0.6);
    this.sfx(owner, 'inferno', c.x, 0.6, 0.4);
  }

  private tickQ(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.q) continue;
      const f = this.fighter(owner);
      if (!this.isForsake(owner) || !this.alive(f)) { s.q = null; continue; }
      const c = { x: s.q.x, y: s.q.y };
      if (this.owns(f)) this.moveBody(f, c.x, c.y);
      if (now - s.q.start < Q_RISE) continue;
      s.q = null;
      const slamR = splashOf(f, SLAM_R);
      // The slam: a hole all the way down.
      if (this.simulates(owner)) {
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - c.x, t.y - c.y) <= slamR + this.bodyR(t) * 0.5) this.hurt(owner, t, SLAM_DMG, c.x, c.y, true);
        }
        this.api.notifyAoe(c.x, c.y, slamR, owner, SLAM_DMG);
      }
      this.holes.push({ owner, x: c.x, y: c.y, born: now, until: now + HOLE_MS, closing: 0 });
      this.addFx('slam', owner, c.x, c.y, slamR, 700);
      this.gesture(owner, 'slam');
      this.sfx(owner, 'gravity-slam', c.x, 0.7, 1);
      this.sfx(owner, 'quake', c.x, 0.6, 0.8);
      this.shake(owner, 500, 0.02);
      const av = this.avatar(owner);
      if (av) av.punch = 1;
    }
  }

  private tickHoles(): void {
    const now = this.now;
    for (let i = this.holes.length - 1; i >= 0; i--) {
      const h = this.holes[i];
      if (h.closing) {
        if (now - h.closing > 700) {
          this.holes.splice(i, 1);
          // A good chunk of the middle stays mined.
          this.ensureGrid();
          for (const k of this.deepTilesNear(h.x, h.y, HOLE_R, 0)) {
            if (this.depth[k] < HOLE_AFTER) { this.depth[k] = HOLE_AFTER; this.prog[k] = 0; this.gridDirty = true; }
            if (this.ore[k] && this.ore[k] < HOLE_AFTER) this.ore[k] = 0;
          }
        }
        continue;
      }
      // Anyone who steps in falls.
      if (this.simulates(h.owner)) {
        for (const t of this.targetsOf(h.owner)) {
          if (Math.hypot(t.x - h.x, t.y - h.y) > HOLE_R * 0.8) continue;
          this.fall(h.owner, t);
        }
      }
      const inside = [...this.hells.values()].some((st) => st.owner === h.owner);
      if (now >= h.until && !inside) { h.closing = now; this.sfx(h.owner, 'stone-rise', h.x, 0.6, 0.6); }
    }
  }

  /** Down into the deepest circle the Forsake has dug to. */
  private fall(owner: Owner, t: Fighter, circleOverride?: number): void {
    if (this.hells.has(t)) return;
    const circle = circleOverride ?? Math.max(1, Math.min(MAX_DEPTH, this.side(owner).maxDug));
    if (owner === 'player' && t === this.api.npc && this.online) this.send(`fsk-hl:${circle}`);
    const run = new HellRun(circle);
    // Who turns the soul's wounds into real damage: the body's own machine.
    const harm = this.owns(t) && (!this.online || t === this.api.player);
    const st: HellStay = { run, owner, acc: 0, hiddenHere: false, wasInvisible: t.forceInvisible, harm, tick: 0 };
    this.hells.set(t, st);
    this.hide(t, st);
    for (const c of this.carts) c.carried.delete(t);
    this.holds.delete(t);
    this.sfx(owner, 'portal', t.x, 0.5, 0.8);
    this.sfx(owner, 'fear-scream', t.x, 0.8, 0.35);
    this.addFx('slam', owner, t.x, t.y, 60, 500);
  }

  private hide(t: Fighter, st: HellStay): void {
    st.hiddenHere = true;
    t.forsakeHell = true;
    t.forceInvisible = true;
    t.setAlpha(0);
    const body = t.body as Phaser.Physics.Arcade.Body | null;
    if (body) { body.setVelocity(0, 0); body.enable = false; }
  }

  private release(t: Fighter, st: HellStay, hole: Hole | null): void {
    t.forsakeHell = false;
    t.forceInvisible = st.wasInvisible;
    if (t.active) t.setAlpha(t.forceInvisible ? 0 : 1);
    const body = t.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.enable = true;
    if (this.owns(t)) {
      const c = hole ?? { x: this.center().x, y: this.center().y };
      const a = Math.random() * TAU;
      const p = this.clamp(c.x + Math.cos(a) * (HOLE_R + 30), c.y + Math.sin(a) * (HOLE_R + 30), 24);
      if (body) body.reset(p.x, p.y); else t.setPosition(p.x, p.y);
    }
  }

  private tickHells(dt: number): void {
    for (const [t, st] of this.hells) {
      const hole = this.holes.find((h) => h.owner === st.owner) ?? null;
      if (!t.active || t.hp <= 0) {
        this.hells.delete(t);
        this.release(t, st, hole);
        continue;
      }
      if (this.owns(t)) {
        t.disarmedUntil = Math.max(t.disarmedUntil, Date.now() + 200);
        if (t !== this.api.player && t !== this.api.npc) t.earthStunnedUntil = Math.max(t.earthStunnedUntil, this.now + 200);
      }
      const input = t === this.api.player ? this.hellInput(st.run) : null;
      const dmg = st.run.update(dt, input);
      st.acc += dmg;
      st.tick += dt;
      if (st.tick >= HELL_TICK && st.acc > 0) {
        st.tick = 0;
        const amt = Math.round(st.acc);
        if (amt >= 1) {
          st.acc -= amt;
          if (st.harm) this.hellHit(st.owner, t, amt);
        }
      }
      if (st.run.done) {
        this.hells.delete(t);
        this.release(t, st, hole);
        this.sfx(st.owner, 'stone-rise', t.x, 1.2, 0.6);
        if (hole && !hole.closing) hole.until = Math.min(hole.until, this.now);
      }
    }
    this.hellClick = false;
  }

  /** A sinner's blow lands on the real body (the hell flag is lifted for just this hit). */
  private hellHit(owner: Owner, t: Fighter, amt: number): void {
    if (this.online && t === this.api.player) {
      t.takeDamage(amt, { source: this.fighter(owner), selfInflicted: true });
      return;
    }
    t.forsakeHell = false;
    t.lastDamageOwner = owner;
    t.takeDamage(amt, { source: this.fighter(owner) });
    t.forsakeHell = true;
  }

  /** The local victim's controls, mapped into the pit. */
  private hellInput(run: HellRun): HellInput {
    const { wKey, aKey, sKey, dKey, pointer } = this.api;
    const v = this.hellView(true);
    // The pit is pinned to the screen, so read the pointer in screen space.
    const cam = this.api.scene.cameras.main;
    const px = (pointer.worldX - cam.scrollX - v.ox) / v.k, py = (pointer.worldY - cam.scrollY - v.oy) / v.k;
    const ang = Math.atan2(py - run.soul.y, px - run.soul.x);
    return {
      ax: (dKey.isDown ? 1 : 0) - (aKey.isDown ? 1 : 0),
      ay: (sKey.isDown ? 1 : 0) - (wKey.isDown ? 1 : 0),
      strike: this.hellClick || pointer.leftButtonDown(),
      ang,
    };
  }

  private hellView(full: boolean): { ox: number; oy: number; k: number } {
    const W = this.api.width, H = this.api.height;
    if (full) {
      const k = Math.min(W / PIT_W, (H - 120) / PIT_H) * 0.9;
      return { ox: (W - PIT_W * k) / 2, oy: (H - PIT_H * k) / 2 - 10, k };
    }
    const k = 0.36;
    return { ox: (W - PIT_W * k) / 2, oy: 70, k };
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.written) { f.forsakeOutgoingMult = 1; f.forsakeSlowMult = 1; }
    for (const [t, st] of this.hells) this.release(t, st, null);
    for (const [f, fn] of this.castHooks) f.off('cast', fn);
    for (const owner of BOTH) {
      const f = this.fighter(owner) as Fighter | undefined;
      if (f) { f.forsakeOutgoingMult = 1; f.forsakeSlowMult = 1; f.forsakeHell = false; }
    }
    this.sides = { player: makeSide(), npc: makeSide() };
    this.cols = this.rows = 0;
    this.depth = new Uint8Array(0);
    this.prog = new Float32Array(0);
    this.ore = new Uint8Array(0);
    this.exposedOre = [];
    this.gridDirty = false;
    this.sticks = [];
    this.carts = [];
    this.hands = [];
    this.holds.clear();
    this.doubled.clear();
    this.holes = [];
    this.hells.clear();
    this.fx = [];
    this.castHooks.clear();
    this.written.clear();
    this.riding = null;
    this.hellClick = false;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.gridGfx, this.groundGfx, this.bodyGfx, this.airGfx, this.uiGfx, this.hellGfx]) g?.destroy();
    this.gridGfx = this.groundGfx = this.bodyGfx = this.airGfx = this.uiGfx = this.hellGfx = null;
    this.hellText?.destroy();
    this.hellText = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.gridGfx) { this.gridGfx = scene.add.graphics().setDepth(1.4); this.gridDirty = true; }
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2.6);
    if (!this.bodyGfx) this.bodyGfx = scene.add.graphics().setDepth(4.9);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.4);
    if (!this.uiGfx) this.uiGfx = scene.add.graphics().setDepth(9.2);
    if (!this.hellGfx) this.hellGfx = scene.add.graphics().setDepth(19.4).setScrollFactor(0);
    if (!this.hellText) {
      this.hellText = scene.add.text(0, 0, '', {
        fontFamily: FONT_DISPLAY, fontSize: '18px', color: '#ffd0b0', stroke: '#1a0000', strokeThickness: 5, align: 'center',
      }).setOrigin(0.5, 0).setDepth(19.45).setScrollFactor(0).setVisible(false);
    }
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new ForsakeAvatar(this.api.scene, (c) => this.api.color(owner, c));
  }

  private ensureAvatars(): void {
    if (this.isForsake('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isForsake('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isForsake('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isForsake('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
      if (!av) continue;
      const f = this.fighter(owner);
      const s = this.side(owner);
      if (av instanceof ForsakeAvatar) {
        av.rage = s.sins / SIN_MAX;
        av.spin = s.drill ? 1 : this.revOf(owner);
        av.drilling = !!s.drill;
      }
      const ang = this.aimAngle(owner);
      av.setFacing(ang);
      av.setMastered(false);
      if (s.q) av.setHold('brace', ang);
      else if (s.rail) av.setHold('reach', ang);
      else if (s.rev || s.drill) av.setHold('gun', ang);
      else av.setHold(null);
      // Up in the air over the middle during the leap.
      let y = f?.y ?? 0;
      if (s.q) y -= Math.sin(Math.PI * Phaser.Math.Clamp((this.now - s.q.start) / Q_RISE, 0, 1)) * 90;
      const hidden = !!f && f.forsakeHell;
      av.update(delta, f?.x ?? 0, y, this.alive(f) && !hidden ? 1 : 0);
    }
  }

  private anyForsake(): boolean { return BOTH.some((o) => this.isForsake(o)); }

  private idle(): boolean {
    if (this.anyForsake()) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !(this.sticks.length || this.carts.length || this.hands.length || this.holes.length || this.fx.length
      || this.holds.size || this.hells.size || this.written.size || this.cols);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.gridGfx) this.destroyLayers();
      return;
    }
    if (!this.anyForsake() && !this.hells.size && !this.holes.length && this.cols) {
      // The Forsake has gone (element swapped away): the floor goes back to normal.
      for (const [f, fn] of this.castHooks) f.off('cast', fn);
      this.castHooks.clear();
      this.cols = 0;
      this.gridDirty = true;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    if (this.anyForsake()) this.ensureGrid();
    this.ensureLayers();
    this.ensureAvatars();
    this.hookCasts();
    this.tickSins();
    this.tickQ();
    this.tickDrills(dt);
    this.tickSticks(dt);
    this.tickRails();
    this.tickCarts(dt);
    this.tickHands();
    this.tickHolds(dt);
    this.tickHoles();
    this.tickHells(dt);
    this.tickRiding();
    this.writeBodies();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.statusTray();
    this.draw();
    this.updateAvatars(delta);
  }

  /** Online: the local player on a remote Forsake's cart. */
  private tickRiding(): void {
    const c = this.riding;
    const me = this.api.player;
    if (!c) return;
    if (!this.carts.includes(c) || !this.alive(me) || me.forsakeHell) { this.riding = null; return; }
    this.moveBody(me, c.x, c.y);
  }

  private statusTray(): void {
    const p = this.api.player;
    const mine = this.isForsake('player');
    const s = this.side('player');
    this.api.setStatusIndicator('forsake-ore', mine && s.ore > 0 ? {
      name: 'Ore', emoji: '⛏️', color: FK.ore, count: Math.round(s.ore * ORE_BONUS * 100), suffix: '%',
      description: 'Ore you have dug through: permanent bonus damage this match.',
    } : null);
    this.api.setStatusIndicator('forsake-sins', mine && s.sins >= 1 ? {
      name: 'Sins', emoji: '👁️', color: FK.eye, count: Math.floor(s.sins),
      description: 'Attacks the enemy has missed you with. Crawl of Sins sends one more hand per 3.',
    } : null);
    this.api.setStatusIndicator('forsake-circle', mine && s.maxDug >= 1 ? {
      name: `Circle ${ROMAN[Math.min(8, s.maxDug - 1)]}`, emoji: '🔥', color: FK.hot, count: s.maxDug, suffix: '/9',
      description: `The deepest you have dug. Hell of Your Own Making sends the enemy to ${CIRCLES[Math.min(8, s.maxDug - 1)].name}.`,
    } : null);
    const pr = p && !mine && this.underForsake(p) ? this.pressure(p) : 0;
    this.api.setStatusIndicator('forsake-pressure', pr > 0.01 ? {
      name: 'Pressure', emoji: '🪨', color: depthColor(5), count: Math.round(pr * 100), suffix: '%',
      description: 'Deep underground: slower, and your attacks are weaker. Climb back up to shake it.',
    } : null);
    const hold = p ? this.holds.get(p) : undefined;
    this.api.setStatusIndicator('forsake-held', hold ? {
      name: 'Sinner\'s Grip', emoji: '🔥', color: FK.fire, until: hold.until,
      description: 'Hellfire hands hold you in the deep. Pressure on you is doubled.',
    } : null);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private drawGrid(): void {
    const g = this.gridGfx;
    if (!g) return;
    const now = this.now;
    if (!this.gridDirty || now - this.lastGridDraw < 60) return;
    this.gridDirty = false;
    this.lastGridDraw = now;
    g.clear();
    this.exposedOre = [];
    if (!this.cols) return;
    const C = this.cols, R = this.rows;
    for (let i = 0; i < C * R; i++) {
      const d = this.depth[i];
      if (this.ore[i] && d === this.ore[i]) this.exposedOre.push(i);
      if (d === 0) continue;
      const x = this.gx + (i % C) * TILE, y = this.gy + Math.floor(i / C) * TILE;
      g.fillStyle(depthColor(d), 0.9);
      g.fillRect(x, y, TILE, TILE);
      // Grain: darker pits and a few pale stones.
      const h = this.hash(i, d);
      g.fillStyle(0x000000, 0.18);
      g.fillCircle(x + 6 + h * 18, y + 8 + ((h * 7) % 1) * 16, 2 + d * 0.2);
      if (d >= 6) {
        // Lava cracks glowing in the deepest rock.
        g.lineStyle(1.4, FK.fire, 0.25 + (d - 6) * 0.12);
        g.lineBetween(x + 4 + h * 10, y + 6, x + 16, y + 18 - h * 6);
        g.lineBetween(x + 16, y + 18 - h * 6, x + 26 - h * 4, y + 26);
      }
    }
    // Rims: a lit lip on edges where the ground steps down, a shadow along the far side.
    for (let i = 0; i < C * R; i++) {
      const d = this.depth[i];
      if (d === 0) continue;
      const c = i % C, r = Math.floor(i / C);
      const x = this.gx + c * TILE, y = this.gy + r * TILE;
      const up = r > 0 ? this.depth[i - C] : 0;
      const dn = r < R - 1 ? this.depth[i + C] : 0;
      const lf = c > 0 ? this.depth[i - 1] : 0;
      const rt = c < C - 1 ? this.depth[i + 1] : 0;
      if (up < d) { g.fillStyle(0x000000, 0.25 + (d - up) * 0.06); g.fillRect(x, y, TILE, Math.min(10, 3 + (d - up) * 1.5)); }
      if (lf < d) { g.fillStyle(0x000000, 0.18 + (d - lf) * 0.04); g.fillRect(x, y, 3 + (d - lf), TILE); }
      if (rt < d) { g.fillStyle(0xff9a6a, 0.08 + (d - rt) * 0.03); g.fillRect(x + TILE - 2, y, 2, TILE); }
      if (dn < d) { g.fillStyle(0xffb08a, 0.12 + (d - dn) * 0.03); g.fillRect(x, y + TILE - 2, TILE, 2); }
    }
  }

  private draw(): void {
    const gg = this.groundGfx, bg = this.bodyGfx, ag = this.airGfx, ug = this.uiGfx, hg = this.hellGfx;
    if (!gg || !bg || !ag || !ug || !hg) return;
    this.drawGrid();
    gg.clear(); bg.clear(); ag.clear(); ug.clear(); hg.clear();
    const now = this.now;
    const t = this.t;

    for (const i of this.exposedOre) {
      if (!this.ore[i] || this.depth[i] !== this.ore[i]) continue;
      const p = this.tileCenter(i);
      drawOre(gg, p.x, p.y, TILE, i * 0.37, t, 1);
    }

    for (const h of this.holes) {
      const open = h.closing ? 1 - (now - h.closing) / 700 : Math.min(1, (now - h.born) / 250);
      drawHole(gg, this.col(h.owner), h.x, h.y, HOLE_R, Math.max(0, open), t);
    }

    // Rails being drawn, and carts on their rails.
    for (const owner of BOTH) {
      const r = this.side(owner).rail;
      if (!r || !r.shown) continue;
      const p = 1 - Phaser.Math.Clamp((r.until - now) / DRAW_MS, 0, 1);
      drawRail(gg, this.col(owner), r.pts, 0.55 + p * 0.4, r.loaded ? 1 : 0);
      const last = r.pts[r.pts.length - 1];
      if (owner === 'player') {
        ug.lineStyle(2, FK.hot, 0.8);
        ug.beginPath();
        ug.arc(last.x, last.y, 12, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - p), false);
        ug.strokePath();
      }
    }
    for (const c of this.carts) {
      const total = c.cum[c.cum.length - 1];
      drawRail(gg, this.col(c.owner), c.pts, Math.max(0.3, 1 - Math.max(0, c.dist - total + 200) / 200), c.loaded ? 0.6 : 0);
      drawCart(bg, this.col(c.owner), c.x, c.y, c.ang, c.loaded, c.carried.size > 0 || this.riding === c, t);
    }

    // Hands.
    for (const h of this.hands) {
      const age = now - h.born;
      if (age < 0) continue;
      let rise = 0;
      let tx = h.lx, ty = h.ly;
      if (age < HAND_EMERGE) rise = (age / HAND_EMERGE) * 0.25;
      else if (!h.grabbed && age < HAND_EMERGE + HAND_LUNGE) rise = 0.25 + ((age - HAND_EMERGE) / HAND_LUNGE) * 0.75;
      else if (h.grabbed && this.alive(h.target)) { rise = 1; tx = h.target.x; ty = h.target.y; }
      else rise = Math.max(0, 1 - (age - HAND_EMERGE - HAND_LUNGE) / 400);
      if (age < HAND_EMERGE && h.owner === 'player') {
        ug.lineStyle(1.5, FK.fire, 0.5);
        ug.strokeCircle(h.lx, h.ly, HAND_GRAB_R);
      } else if (age < HAND_EMERGE) {
        gg.lineStyle(2, FK.fire, 0.55);
        gg.strokeCircle(h.lx, h.ly, HAND_GRAB_R);
      }
      drawHand(bg, this.col(h.owner), h.x, h.y, tx, ty, rise, h.grabbed, t + h.x * 0.01, h.weak ? 0.75 : 1);
    }

    // Sticks of dynamite.
    for (const st of this.sticks) {
      const h = this.stickH(st);
      drawDynamite(h > 50 ? ag : bg, this.col(st.owner), st.x, st.y, h, st.rot, st.power, t);
      if (st.mode === 'arc') {
        const p = (now - st.born) / STICK_FLIGHT;
        gg.lineStyle(1.5, FK.hot, 0.25 + 0.4 * p);
        gg.strokeCircle(st.lx, st.ly, splashOf(this.fighter(st.owner), BLAST_R) * (1.2 - p * 0.2));
      }
    }

    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!this.isForsake(owner) || !f?.active || f.forsakeHell) continue;
      // The leap: a shadow on the floor where it will come down.
      if (s.q) {
        const p = Phaser.Math.Clamp((now - s.q.start) / Q_RISE, 0, 1);
        gg.fillStyle(0x000000, 0.25 + p * 0.3);
        gg.fillEllipse(f.x, f.y + 18, 40 + p * 60, 14 + p * 20);
        ug.lineStyle(2, FK.hot, 0.4 + p * 0.5);
        ug.strokeCircle(f.x, f.y, splashOf(f, SLAM_R) * (1.3 - p * 0.3));
      }
      // Revving: a heat bar under the knight.
      if (s.rev && owner === 'player') {
        const c = this.revOf(owner);
        ug.fillStyle(0x000000, 0.5);
        ug.fillRect(f.x - 22, f.y + 28, 44, 5);
        ug.fillStyle(c >= 1 ? FK.fireLit : FK.hot, 0.95);
        ug.fillRect(f.x - 22, f.y + 28, 44 * c, 5);
      }
      if (s.drill) {
        const tip = this.drillTip(owner);
        ag.fillStyle(FK.ember, 0.2 + Math.random() * 0.2);
        ag.fillCircle(tip.x, tip.y, 10 + Math.random() * 6);
        // Rubble kicked up from the hole under the feet.
        if (Math.random() < 0.5) {
          const a = Math.random() * TAU;
          gg.fillStyle(depthColor(this.depthAt(f.x, f.y) + 1), 0.9);
          gg.fillCircle(f.x + Math.cos(a) * 18, f.y + 14 + Math.sin(a) * 6, 2 + Math.random() * 2);
        }
      }
    }

    // Held bodies: a burning grip round them.
    for (const [f, h] of this.holds) {
      if (!f.active) continue;
      bg.lineStyle(3, FK.fire, 0.6 + Math.sin(t * 20) * 0.2);
      bg.strokeCircle(f.x, f.y, this.bodyR(f) + 6);
      bg.lineStyle(2, FK.fire, 0.35);
      bg.lineBetween(f.x, f.y, h.ox, h.oy);
    }

    for (const e of this.fx) {
      const p = (now - e.born) / e.ms;
      const a = 1 - p;
      switch (e.kind) {
        case 'blast': {
          ag.fillStyle(FK.fireLit, 0.6 * a);
          ag.fillCircle(e.x, e.y, e.r * (0.3 + p * 0.5));
          ag.fillStyle(FK.fire, 0.35 * a);
          ag.fillCircle(e.x, e.y, e.r * (0.5 + p * 0.5));
          ag.lineStyle(3, 0x2a0a04, 0.7 * a);
          ag.strokeCircle(e.x, e.y, e.r * (0.6 + p * 0.4));
          for (let k = 0; k < 9; k++) {
            const ang = k * (TAU / 9) + e.born;
            const d = e.r * (0.3 + p * 0.9);
            ag.fillStyle(k % 2 ? 0x3a2418 : FK.ember, a);
            ag.fillCircle(e.x + Math.cos(ang) * d, e.y + Math.sin(ang) * d - Math.sin(Math.PI * p) * 20, 3 * a + 1);
          }
          break;
        }
        case 'ore': {
          ag.fillStyle(FK.oreLit, a);
          for (let k = 0; k < 6; k++) {
            const ang = k * (TAU / 6);
            ag.fillCircle(e.x + Math.cos(ang) * e.r * p, e.y + Math.sin(ang) * e.r * p - p * 20, 2.5 * a + 1);
          }
          ag.lineStyle(2, FK.ore, a);
          ag.strokeCircle(e.x, e.y, e.r * p);
          break;
        }
        case 'slam': {
          gg.fillStyle(0x000000, 0.3 * a);
          gg.fillEllipse(e.x, e.y, e.r * 2, e.r * 1.3);
          ag.lineStyle(5, FK.fire, a);
          ag.strokeEllipse(e.x, e.y, e.r * 2 * (0.4 + p * 0.6), e.r * 1.3 * (0.4 + p * 0.6));
          for (let k = 0; k < 10; k++) {
            const ang = k * (TAU / 10) + 0.2;
            gg.lineStyle(2, 0x1a0806, 0.8 * a);
            gg.lineBetween(e.x, e.y, e.x + Math.cos(ang) * e.r * 0.9, e.y + Math.sin(ang) * e.r * 0.6);
          }
          break;
        }
        case 'spark': {
          ag.lineStyle(2, FK.fireLit, a);
          for (let k = 0; k < 5; k++) {
            const ang = k * 1.3 + e.born;
            ag.lineBetween(e.x, e.y, e.x + Math.cos(ang) * e.r * (0.4 + p), e.y + Math.sin(ang) * e.r * (0.4 + p));
          }
          break;
        }
        case 'crash': {
          ag.fillStyle(0xffffff, 0.7 * a);
          ag.fillCircle(e.x, e.y, e.r * 0.4 * (1 + p));
          ag.lineStyle(2.5, FK.hot, a);
          ag.strokeCircle(e.x, e.y, e.r * (0.6 + p * 0.6));
          break;
        }
      }
    }

    this.drawHell(hg);
  }

  /** The ring of hell: full-screen for a local victim, a small window above the arena for anyone else. */
  private drawHell(g: Phaser.GameObjects.Graphics): void {
    const tx = this.hellText;
    let shown: [Fighter, HellStay] | null = null;
    for (const e of this.hells) {
      if (e[0] === this.api.player) { shown = e; break; }
      if (!shown && (e[0] === this.api.npc || e[0] === this.api.player)) shown = e;
    }
    if (!shown) {
      for (const e of this.hells) { shown = e; break; }
    }
    if (!shown || !tx) { tx?.setVisible(false); return; }
    const [f, st] = shown;
    const full = f === this.api.player;
    const v = this.hellView(full);
    const run = st.run;
    const fade = Math.min(1, run.t / 0.35, (run.dur - run.t) / 0.35 + 0.001);
    const W = this.api.width, H = this.api.height;
    if (full) {
      g.fillStyle(0x0a0000, 0.94 * fade);
      g.fillRect(0, 0, W, H);
    } else {
      g.fillStyle(0x000000, 0.6 * fade);
      g.fillRect(v.ox - 10, v.oy - 30, PIT_W * v.k + 20, PIT_H * v.k + 40);
    }
    const soul = this.elementColor(f);
    run.draw(g, v.ox, v.oy, v.k, soul, fade);
    // Time left: a bar of fire along the bottom.
    const left = run.left / run.dur;
    g.fillStyle(0x000000, 0.6 * fade);
    g.fillRect(v.ox, v.oy + PIT_H * v.k + 6, PIT_W * v.k, full ? 8 : 4);
    g.fillStyle(FK.fire, fade);
    g.fillRect(v.ox, v.oy + PIT_H * v.k + 6, PIT_W * v.k * left, full ? 8 : 4);
    const c = run.def;
    tx.setVisible(true).setAlpha(fade);
    if (full) {
      tx.setFontSize(20);
      tx.setText(`CIRCLE ${ROMAN[run.circle - 1]} — ${c.name.toUpperCase()}\n${c.rule}   Climb out in ${Math.ceil(run.left)}s`);
      tx.setPosition(W / 2, Math.max(4, v.oy - 56));
    } else {
      tx.setFontSize(12);
      tx.setText(`CIRCLE ${ROMAN[run.circle - 1]} — ${c.name.toUpperCase()}`);
      tx.setPosition(W / 2, v.oy - 24);
    }
  }

  private elementColor(f: Fighter): number {
    const c = (f as unknown as { element?: { color?: number } }).element?.color;
    return typeof c === 'number' ? c : 0xcccccc;
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  /** A local victim's clicks belong to the soul down in the pit, not to their abilities. */
  capturesPointer(pointer: Phaser.Input.Pointer): boolean {
    const p = this.api.player;
    if (!p || !this.hells.has(p)) return false;
    if (pointer.leftButtonDown()) this.hellClick = true;
    return true;
  }

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isForsake('player')) return;
    const p = this.api.player;
    if (!this.alive(p) || p.forsakeHell) return;
    const s = this.side('player');
    if (s.q) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;

    // Drill: hold to rev, release to drill.
    const down = pointer.leftButtonDown();
    if (down && !s.rev && this.clickReady('player')) this.startRev('player');
    if (!down && s.rev) {
      this.releaseRev('player');
      if (!p.castAbility(FORSAKE_ID.click, ctx())) s.pendingCharge = 0;
    }

    if (just(eKey)) {
      if (this.eReady('player')) p.castAbility(FORSAKE_ID.e, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
    if (just(rKey)) {
      if (this.rReady('player')) p.castAbility(FORSAKE_ID.r, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
    if (just(fKey)) {
      if (this.fReady('player')) p.castAbility(FORSAKE_ID.f, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
    if (just(qKey)) {
      if (this.qReady('player')) p.castAbility(FORSAKE_ID.q, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
  }

  private speedMult(who: Owner): number {
    const f = this.fighter(who);
    if (!this.alive(f)) return 1;
    let m = 1;
    if (this.holds.has(f)) m *= 0.05;
    else if (this.underForsake(f)) m *= this.pressureSlow(f);
    if (this.isForsake(who)) {
      const s = this.side(who);
      if (s.rev) m *= REV_SPEED;
      if (s.drill) m *= DRILL_SPEED;
    }
    return m;
  }

  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  private carriedBy(f: Fighter): Cart | null {
    for (const c of this.carts) if (c.carried.has(f)) return c;
    return this.riding && f === this.api.player ? this.riding : null;
  }

  playerVelocity(_speed: number): { vx: number; vy: number } | null {
    const p = this.api.player;
    if (!this.alive(p)) return null;
    if (p.forsakeHell || this.carriedBy(p)) return { vx: 0, vy: 0 };
    const h = this.holds.get(p);
    if (h) {
      // Dragged toward the deep.
      const d = Math.hypot(h.ox - p.x, h.oy - p.y);
      return d > 4 ? { vx: ((h.ox - p.x) / d) * DRAG_SPEED, vy: ((h.oy - p.y) / d) * DRAG_SPEED } : { vx: 0, vy: 0 };
    }
    if (this.isForsake('player') && this.side('player').q) return { vx: 0, vy: 0 };
    return null;
  }

  isPlayerControlLost(): boolean {
    const p = this.api.player;
    if (!p) return false;
    if (p.forsakeHell || this.carriedBy(p) || this.holds.has(p)) return true;
    return this.isForsake('player') && !!this.side('player').q;
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n || !this.owns(n)) return false;
    if (n.forsakeHell || this.carriedBy(n) || this.holds.has(n)) return true;
    return this.isForsake('npc') && !!this.side('npc').q;
  }

  cancelCharges(f: Fighter): string[] {
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f) continue;
      const s = this.side(owner);
      const out: string[] = [];
      if (s.rev) { s.rev = null; out.push('Infernal Drill'); }
      if (s.rail) { s.rail = null; out.push('Predestination'); }
      return out;
    }
    return [];
  }

  getBarRatio(abilityId: string, time: number): number | null {
    if (!this.isForsake('player')) return null;
    const s = this.side('player');
    const r = (k: Slot): number => Phaser.Math.Clamp(1 - (s.readyAt[k] - time) / s.cdLen[k], 0, 1);
    switch (abilityId) {
      case FORSAKE_ID.click:
        if (s.rev) return this.revOf('player');
        if (s.drill) return Math.max(0, s.drill.until - time) / s.drill.len;
        return r('click');
      case FORSAKE_ID.e: return r('e');
      case FORSAKE_ID.r: return s.rail ? Phaser.Math.Clamp(1 - (s.rail.until - time) / DRAW_MS, 0, 1) : r('r');
      case FORSAKE_ID.f: return r('f');
    }
    return null;
  }

  /** Online pseudo-casts, all `fsk-`. They describe the sender's Forsake (our npc) or our own body. */
  replayNet(id: string): boolean {
    if (!id.startsWith('fsk-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const s = this.side('npc');
    const me = this.api.player;
    switch (head) {
      case 'fsk-rv':
        s.rev = { start: this.now };
        break;
      case 'fsk-dc':
        s.rev = null;
        s.pendingCharge = Phaser.Math.Clamp(n(0), 0, 1);
        break;
      case 'fsk-bat': {
        const x = this.mx(n(0)), y = n(1);
        let best: Stick | null = null;
        let bd = Infinity;
        for (const st of this.sticks) {
          if (st.owner !== 'npc') continue;
          const d = Math.hypot(st.x - x, st.y - y);
          if (d < bd) { bd = d; best = st; }
        }
        if (!best) {
          best = { owner: 'npc', x0: x, y0: y, lx: x, ly: y, born: this.now, mode: 'arc', x, y, vx: 0, vy: 0, travelled: 0, power: 1, batAt: -99999, rot: 0 };
          this.sticks.push(best);
        }
        best.x = x; best.y = y;
        this.bat(best, n(2), Phaser.Math.Clamp(n(3), 1, POWER_MAX));
        break;
      }
      case 'fsk-rl': {
        const loaded = rest[0] === '1';
        const pts = (rest[1] ?? '').split(';').map((p) => {
          const [a, b] = p.split(',');
          return { x: this.mx(Number(a) || 0), y: Number(b) || 0 };
        }).filter((p) => Number.isFinite(p.x));
        s.rail = null;
        if (pts.length >= 2) this.launchCart('npc', pts, loaded);
        break;
      }
      case 'fsk-cg': {
        const c = [...this.carts].reverse().find((k) => k.owner === 'npc');
        if (c && this.alive(me)) { this.riding = c; c.hit.add(me); }
        break;
      }
      case 'fsk-hg':
        if (this.alive(me)) this.grab('npc', me, this.mx(n(0)), n(1), Math.max(100, n(2)), n(3) === 1);
        break;
      case 'fsk-hl':
        if (this.alive(me)) this.fall('npc', me, Phaser.Math.Clamp(n(0), 1, 9));
        break;
      case 'fsk-sn':
        s.sins = Phaser.Math.Clamp(n(0), 0, SIN_MAX);
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every check kit-side:
  //   Dynamite → drill bat: after a throw it revs and walks the drill tip under the falling stick
  //     (`npcBatSpot`), so the stick is batted at its target with the bigger blast.
  //   Predestination → Dynamite: while its rail is going down it throws dynamite to load the cart.
  //   Digging → pressure → Crawl of Sins: it casts F when its target stands near deep tiles
  //     (`npcDeepNear`), or when the enemy has missed it enough for a big handful (`npcSins`).
  //   Hell's hole → Crawl of Sins: with its hole open and the target near the rim, F's hands reach
  //     up out of the hole and drag the target in.
  //   Ore: with nothing to hit it walks onto exposed ore and drills it out (`npcOreSpot`).
  //   Q waits until it has dug a few circles deep (`npcCircle`), so the drop hurts.

  npcBatSpot(): Pt | null {
    const f = this.fighter('npc');
    for (const st of this.sticks) {
      if (st.owner !== 'npc' || st.mode !== 'arc') continue;
      const a = this.aimAngle('npc');
      // Stand so the drill's tip meets the stick where it comes down.
      return this.clamp(st.lx - Math.cos(a) * TIP, st.ly - Math.sin(a) * TIP, 20);
    }
    void f;
    return null;
  }

  npcDeepNear(t: Fighter): boolean {
    return this.deepTilesNear(t.x, t.y, HAND_SEARCH * 0.8, HAND_DEEP).length >= 2;
  }

  npcSins(): number { return this.side('npc').sins; }

  npcCircle(): number { return this.side('npc').maxDug; }

  npcOreSpot(): Pt | null {
    const f = this.fighter('npc');
    let best: Pt | null = null;
    let bd = 240;
    for (let i = 0; i < this.ore.length; i++) {
      if (!this.ore[i]) continue;
      // Ore within two levels of the surface it stands on is worth going for.
      if (this.ore[i] - this.depth[i] > 2) continue;
      const p = this.tileCenter(i);
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    if (s.q || tgt.forsakeHell) {
      if (tgt.forsakeHell) {
        // The enemy is in hell: dig deeper meanwhile.
        if (!s.rev && !s.drill && this.clickReady('npc')) this.startRev('npc');
        else if (s.rev && this.revOf('npc') >= 1) { this.releaseRev('npc'); return cast(FORSAKE_ID.click, b.self.x + 30, b.self.y); }
      }
      return null;
    }

    // The rail is going down: load it.
    if (s.rail) {
      if (!b.skipSpecials && this.eReady('npc')) return cast(FORSAKE_ID.e, tgt.x, tgt.y);
      return null;
    }

    // A stick is in the air: get under it with the drill revving.
    const bat = this.npcBatSpot();
    if (bat) {
      b.moveToward(bat.x, bat.y, 6);
      if (!s.rev && !s.drill && this.clickReady('npc')) this.startRev('npc');
      return null;
    }
    if (s.drill) { b.moveToward(tgt.x, tgt.y, 30); return null; }

    if (s.rev) {
      // Strip Mine wants the long burst until there is a pit to fight from.
      const want = this.focus('npc', 'mine') && this.depthAt(b.self.x, b.self.y) < 5 ? 0.9 : b.dist < 90 ? 0.55 : 0.3;
      if (this.revOf('npc') >= want && b.dist < DRILL_REACH + this.bodyR(tgt) + 24) {
        this.releaseRev('npc');
        const c = cast(FORSAKE_ID.click, tgt.x, tgt.y);
        if (!c) s.pendingCharge = 0;
        return c;
      }
      if (this.revOf('npc') >= 1 && b.dist > (this.focus('npc', 'mine') ? 0 : 220)) {
        // Too far to reach: drill the floor here instead.
        this.releaseRev('npc');
        return cast(FORSAKE_ID.click, tgt.x, tgt.y);
      }
      b.moveToward(tgt.x, tgt.y, 30);
      return null;
    }

    if (!b.skipSpecials) {
      const hole = this.openHole('npc');
      if (this.fReady('npc') && hole && Math.hypot(tgt.x - hole.x, tgt.y - hole.y) < HOLE_R + 150) {
        const c = cast(FORSAKE_ID.f); if (c) return c;
      }
      const c0 = this.center();
      if (this.qReady('npc') && (this.npcCircle() >= 3 || b.hpRatio < 0.4) && Math.hypot(tgt.x - c0.x, tgt.y - c0.y) < 260) {
        const c = cast(FORSAKE_ID.q); if (c) return c;
      }
      if (this.fReady('npc') && (this.npcDeepNear(tgt) || this.npcSins() >= (this.focus('npc', 'damnation') ? 3 : 6)) && b.dist < 420) {
        const c = cast(FORSAKE_ID.f); if (c) return c;
      }
      if (this.rReady('npc') && b.dist > 120 && b.dist < 420) {
        const c = cast(FORSAKE_ID.r); if (c) return c;
      }
      if (this.eReady('npc') && b.dist < 220) {
        const c = cast(FORSAKE_ID.e, tgt.x, tgt.y); if (c) return c;
      }
    }

    const ore = b.dist > 260 ? this.npcOreSpot() : null;
    if (ore) {
      b.moveToward(ore.x, ore.y, 6);
      if (Math.hypot(ore.x - b.self.x, ore.y - b.self.y) < 14 && this.clickReady('npc')) this.startRev('npc');
      return null;
    }
    b.moveToward(tgt.x, tgt.y, 40);
    if (b.dist < 170 && this.clickReady('npc')) this.startRev('npc');
    return null;
  }
}

// Keep the hell's length visible next to the kit's other numbers.
export const FORSAKE_HELL_MS = HELL_MS;
// The element, for anything that wants the ability list without the kit.
export const FORSAKE_ELEMENT = forsakeElement;
