import Phaser from 'phaser';
import type { DamageOpts, Fighter } from '../../entities/Fighter';
import type { KitArenaApi, Owner } from './KitModule';
import type { SpaceColorFn } from './SpaceVisuals';
import {
  ChipState, drawBigCube, drawEyehole, drawLitter, drawSaw, drawShard, drawStabilityBar, drawSwordAura, drawThrone, drawWorld, drawWorldBreak,
} from './SpaceUpgradeVisuals';

/**
 * Reformation (Space's Q): the white portal, and the world on the other side of it.
 *
 * One world at a time, whoever made it. It is a square, and it keeps its size in `half` only; the arena's own walls
 * are moved in to match (`physics.world.setBounds`), so every kit's dashes, teleports and bots' footwork read the new
 * size without being told. Where the floor is not ours to move (Invasion, bosses, mapped rooms: `ownsFloor()` false)
 * the square is held by hand round whoever the eyehole took, and the rest of the room stays as it was.
 *
 * Online the owner's machine keeps the stability, the litter and the saws and sends them over (`spc-tg/qb/sw/sx/sl/bg/end`);
 * each machine moves only its own bodies.
 */

type Pt = { x: number; y: number };
type Body = Phaser.Physics.Arcade.Body;
export type WallSide = 'l' | 'r' | 't' | 'b';
export type Toggle = 'cut' | 'shatter' | 'collapse' | 'domination';
export const TOGGLES: Toggle[] = ['cut', 'shatter', 'collapse', 'domination'];
export interface Box { l: number; t: number; r: number; b: number }

const PORTAL_MS = 1300;
/** The jump in: they can still be seen for this long. */
const LEAP_MS = 260;
const LOCAL_REACH = 260;
const WORLD_HALF = 195;
const LOCAL_HALF = 170;
/** The world sits a little low, to leave the bar and the throne their room. */
const WORLD_DROP = 38;
const CUT_SIZE = 0.68;
const CLOSE_MS = 650;

// Stability, out of 100: what the world costs a second, and what each effect adds.
export const STABILITY_MAX = 100;
const DRAIN = 4.5;
const DRAINS: Record<Toggle, number> = { cut: 2.5, shatter: 1.5, collapse: 3, domination: 3 };
/** Switching one on costs this at once, so flicking them is not free. */
const SWITCH_COST = 3;
const SLAM_COST = 5;

// Shatter
const LITTER = 9;
const LITTER_TESSERACT = 14;
export const LITTER_HALF = 14;
const SYNC_MS = 120;

// Collapse
const SAW_EVERY = 2400;
const SAW_R = 25;
const SAW_SPEED = 330;
const SAW_DMG = 9;
const SAW_TICK_MS = 200;
const SAW_SHARDS = 10;
const SAW_SHARD_DMG = 9;

// Reality Throne (Q+)
const SIT_MS = 850;
const HOP_MS = 360;
const BIG_HALF = 38;
const BIG_REST_MS = 1400;
const BIG_MAX_V = 1500;
/** A cube has to meet the wall this fast to do anything. */
const SLAM_V = 380;
const SLAM_DEPTH = 90;
const SLAM_ALONG = 130;
const SLAM_DMG = 34;
const SLAM_LAUNCH = 1150;
const SLAM_WALL_DMG = 26;
const SLAM_STUN_MS = 450;
const SLAM_SHARDS = 9;
const SLAM_SHARD_DMG = 7;
const BOT_SLAM_MS = 2600;

// Domination
const AURA_R = 92;
const AURA_TICK_MS = 400;
const AURA_DMG = 5;
const SWORDS = 6;

const CHIP_W = 118, CHIP_H = 24, CHIP_GAP = 8, BAR_W = 496;

interface Litter { x: number; y: number; rot: number; vx: number; vy: number; red: boolean; to: Pt | null }
interface Saw { id: number; x: number; y: number; vx: number; vy: number; red: boolean }
interface Shard { x: number; y: number; vx: number; vy: number; born: number; until: number; dmg: number; red: boolean; struck: Set<Fighter> }
interface Big {
  i: number; x: number; y: number; vx: number; vy: number; red: boolean; homeX: number; homeY: number; restUntil: number;
  /** A bot's throw: the wall it is charging at, and whether it has lined up yet. */
  auto: { side: WallSide; at: number; charging: boolean } | null;
  to: Pt | null;
}
interface Flight { nx: number; ny: number; until: number; landed: boolean }
interface Sit { from: Pt; at: number; to: Pt }

interface World {
  owner: Owner;
  /** The arena's walls were moved in; otherwise the square is held by hand. */
  global: boolean;
  born: number;
  px: number; py: number;
  formedAt: number;
  cx: number; cy: number;
  half: number; base: number;
  stability: number;
  on: Record<Toggle, boolean>;
  litter: Litter[];
  saws: Saw[];
  nextSaw: number;
  shards: Shard[];
  bigs: Big[];
  held: Big | null;
  members: Set<Fighter>;
  sit: Sit | null;
  auraTick: number;
  botSlam: number;
  walls: { side: WallSide; at: number; born: number }[];
}

export interface WorldHost {
  readonly api: KitArenaApi;
  readonly now: number;
  ownsFloor(): boolean;
  stripTop(): number;
  fighter(o: Owner): Fighter;
  simulates(o: Owner): boolean;
  targetsOf(o: Owner): Fighter[];
  /** The bodies this machine moves for that side (an ally's are the husks). */
  movable(o: Owner): Fighter[];
  localBodies(): Fighter[];
  hit(o: Owner, t: Fighter, dmg: number, opts?: DamageOpts): void;
  stun(f: Fighter, ms: number, by: Owner): void;
  place(f: Fighter, x: number, y: number): void;
  bodyR(f: Fighter): number;
  alive(f: Fighter | null | undefined): boolean;
  col(o: Owner): SpaceColorFn;
  sfx(o: Owner, name: string, x: number, rate?: number, volume?: number): void;
  relay(o: Owner, id: string): void;
  up(o: Owner, slot: string): boolean;
  tesseract(o: Owner): boolean;
  /** Can this fighter walk in the nothing outside? */
  walksVoid(o: Owner): boolean;
}

const INWARD: Record<WallSide, Pt> = { l: { x: 1, y: 0 }, r: { x: -1, y: 0 }, t: { x: 0, y: 1 }, b: { x: 0, y: -1 } };
const FLIP: Record<WallSide, WallSide> = { l: 'r', r: 'l', t: 't', b: 'b' };

export class SpaceWorld {
  private w: World | null = null;
  /** The arena as it was, kept until the walls are back where they were. */
  private full: Box | null = null;
  private lastWalls: Box | null = null;
  private flights = new Map<Fighter, Flight>();
  private sawTicks = new Map<Fighter, number>();
  /** Bodies let out of the arena's walls: on the throne, or walking in the nothing. */
  private loose = new Set<Fighter>();
  private untouchable: Fighter | null = null;
  private closing: { box: Box; born: number; owner: Owner } | null = null;
  private sawIds = 0;
  private syncAt = 0;
  private bigSyncAt = 0;
  private wasDown = false;
  private captured = false;
  private texts: Phaser.GameObjects.Text[] = [];
  private keys: Phaser.Input.Keyboard.Key[] = [];
  private backGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;

  constructor(private readonly h: WorldHost) {}

  // ── Reads ────────────────────────────────────────────────────────────────

  get busy(): boolean { return !!this.w || !!this.closing || this.flights.size > 0; }
  get owner(): Owner | null { return this.w?.owner ?? null; }
  get formed(): boolean { return !!this.w && this.w.formedAt > 0; }
  owns(o: Owner): boolean { return this.w?.owner === o; }
  get stability(): number { return this.w?.stability ?? 0; }
  isOn(t: Toggle): boolean { return !!this.w?.on[t]; }
  get litter(): readonly Litter[] { return this.w?.litter ?? []; }
  get saws(): readonly Saw[] { return this.w?.saws ?? []; }
  get bigCubes(): readonly Big[] { return this.w?.bigs ?? []; }
  get sawRadius(): number { return SAW_R; }
  get bigHalf(): number { return BIG_HALF; }
  box(): Box | null { const w = this.w; return w && w.formedAt ? { l: w.cx - w.half, t: w.cy - w.half, r: w.cx + w.half, b: w.cy + w.half } : null; }
  /** The whole arena, nothing included, while a world has its walls. */
  outer(): Box | null { return this.w?.global && this.w.formedAt ? this.full : null; }
  /** Out in the nothing: cut space, for whoever can stand there. */
  inVoid(x: number, y: number): boolean {
    const b = this.box();
    return !!b && !!this.outer() && (x < b.l || x > b.r || y < b.t || y > b.b);
  }
  /** Jumping through, sitting up there or hopping down: not theirs to steer. */
  scripted(o: Owner): boolean { return this.w?.owner === o && (!this.w.formedAt || !!this.w.sit); }
  hides(o: Owner): boolean { return this.w?.owner === o && !this.w.formedAt && this.h.now - this.w.born > LEAP_MS; }
  flying(f: Fighter): boolean { const q = this.flights.get(f); return !!q && !q.landed; }

  // ── Opening ──────────────────────────────────────────────────────────────

  open(owner: Owner): boolean {
    const h = this.h, f = h.fighter(owner);
    if (this.w?.owner === owner) return false;
    if (this.w) this.end(false); // a world inside a world: the new one takes its place
    this.closing = null;
    this.w = {
      owner, global: h.ownsFloor(), born: h.now, px: f.x, py: f.y, formedAt: 0, cx: 0, cy: 0, half: 0, base: 0, stability: STABILITY_MAX,
      on: { cut: false, shatter: false, collapse: false, domination: false },
      litter: [], saws: [], nextSaw: 0, shards: [], bigs: [], held: null, members: new Set(), sit: null, auraTick: 0, botSlam: h.now + 4200, walls: [],
    };
    this.untouchable = f;
    f.isInvincible = true;
    h.sfx(owner, 'portal', f.x, 0.6, 0.9);
    return true;
  }

  private form(w: World): void {
    const h = this.h, b = h.api.bounds, f = h.fighter(w.owner);
    const full = this.full ?? { l: b.left, t: b.top, r: b.right, b: b.bottom };
    w.formedAt = h.now;
    if (w.global) {
      this.full = full;
      w.cx = (full.l + full.r) / 2;
      w.base = Math.min(WORLD_HALF, (full.b - full.t) * 0.34, (full.r - full.l) * 0.34);
      w.cy = Math.min((full.t + full.b) / 2 + WORLD_DROP, full.b - w.base - 8);
    } else {
      w.base = Math.min(LOCAL_HALF, (full.b - full.t) * 0.42, (full.r - full.l) * 0.42);
      w.cx = Phaser.Math.Clamp(w.px, full.l + w.base, full.r - w.base);
      w.cy = Phaser.Math.Clamp(w.py, full.t + w.base, full.b - w.base);
    }
    w.half = w.base;
    w.nextSaw = h.now;
    const pull = new Set<Fighter>(w.global ? h.localBodies() : h.movable(w.owner).filter((t) => !t.netGhost && Math.hypot(t.x - w.px, t.y - w.py) <= LOCAL_REACH + h.bodyR(t)));
    for (const t of pull) if (t !== f && this.canMove(t)) this.bring(w, t);
    if (h.up(w.owner, 'q')) {
      w.sit = { from: this.throneAt(w), at: h.now, to: this.held(w, w.px, w.py, 40) };
      for (let i = 0; i < 4; i++) {
        const s = i < 2 ? -1 : 1, x = w.cx + s * (w.base + BIG_HALF + 58), y = w.cy + (i % 2 ? 86 : -86);
        w.bigs.push({ i, x, y, vx: 0, vy: 0, red: i === 0 || i === 3, homeX: x, homeY: y, restUntil: 0, auto: null, to: null });
      }
    }
    this.moveWalls(w);
    if (!w.sit && !f.netGhost) { const p = this.held(w, w.px, w.py, 30); h.place(f, p.x, p.y); }
    if (!w.sit) this.letBeHit();
    h.sfx(w.owner, 'stone-slam', w.cx, 0.7, 0.9);
    h.api.scene.cameras.main.shake(260, 0.008);
  }

  private canMove(f: Fighter): boolean { const b = f.body as Body | null; return !f.netGhost && !!b && b.enable && b.moves !== false && !b.immovable; }

  /** Everyone lands where they stood, squeezed to fit. */
  private bring(w: World, f: Fighter): void {
    const r = this.h.bodyR(f) + 4, b = this.full;
    if (w.global && b) {
      const k = (w.half - r) * 2;
      this.h.place(f, w.cx + ((f.x - b.l) / (b.r - b.l) - 0.5) * k, w.cy + ((f.y - b.t) / (b.b - b.t) - 0.5) * k);
    } else {
      const p = this.held(w, f.x, f.y, r);
      this.h.place(f, p.x, p.y);
    }
    w.members.add(f);
  }

  private held(w: World, x: number, y: number, r: number): Pt {
    const k = Math.max(2, w.half - r);
    return { x: Phaser.Math.Clamp(x, w.cx - k, w.cx + k), y: Phaser.Math.Clamp(y, w.cy - k, w.cy + k) };
  }
  private throneAt(w: World): Pt { return { x: w.cx, y: w.cy - w.base - 36 }; }

  private moveWalls(w: World): void {
    if (!w.global || !this.full) return;
    const wb = this.h.api.scene.physics.world.bounds, was = this.lastWalls ?? this.full;
    // Somebody else has moved the walls since (Magic's cave): leave theirs alone.
    if (Math.abs(wb.x - was.l) > 1 || Math.abs(wb.width - (was.r - was.l)) > 1) return;
    this.lastWalls = { l: w.cx - w.half, t: w.cy - w.half, r: w.cx + w.half, b: w.cy + w.half };
    this.h.api.scene.physics.world.setBounds(this.lastWalls.l, this.lastWalls.t, w.half * 2, w.half * 2);
  }

  /** Put the arena's walls back. Asked again every frame until they are, in case another kit put ours back after us. */
  restoreWalls(): void {
    const b = this.full, last = this.lastWalls;
    if (!b || !last || this.w) return;
    const wb = this.h.api.scene.physics.world.bounds;
    if (Math.abs(wb.x - last.l) < 1 && Math.abs(wb.width - (last.r - last.l)) < 1) this.h.api.scene.physics.world.setBounds(b.l, b.t, b.r - b.l, b.b - b.t);
  }

  // ── Ending ───────────────────────────────────────────────────────────────

  end(tell = true): void {
    const w = this.w;
    if (!w) return;
    const b = this.box();
    this.w = null;
    this.restoreWalls();
    this.letBeHit();
    for (const f of this.loose) this.setLoose(f, false);
    this.loose.clear();
    for (const t of this.texts) t.destroy();
    this.texts = [];
    this.captured = false;
    if (w.sit) { const f = this.h.fighter(w.owner); if (f?.active && !f.netGhost) this.h.place(f, w.sit.to.x, w.sit.to.y); }
    if (b) {
      this.closing = { box: b, born: this.h.now, owner: w.owner };
      this.h.sfx(w.owner, 'crystal-shatter', w.cx, 0.7, 0.9);
      this.h.api.scene.cameras.main.shake(320, 0.01);
    }
    if (tell) this.h.relay(w.owner, 'spc-end');
  }

  reset(): void {
    // The arena sets its own walls at every match start; this only drops ours.
    this.letBeHit();
    for (const f of this.loose) this.setLoose(f, false);
    this.loose.clear();
    this.w = null; this.full = null; this.lastWalls = null; this.closing = null;
    this.flights.clear(); this.sawTicks.clear();
    this.wasDown = this.captured = false;
    for (const t of this.texts) t.destroy();
    this.texts = [];
    this.keys = [];
    this.dropGfx();
  }

  private dropGfx(): void { for (const g of [this.backGfx, this.airGfx, this.hudGfx]) g?.destroy(); this.backGfx = this.airGfx = this.hudGfx = null; }
  private letBeHit(): void { if (this.untouchable) { this.untouchable.isInvincible = false; this.untouchable = null; } }
  private setLoose(f: Fighter, on: boolean): void { (f.body as Body | null)?.setCollideWorldBounds(!on); }

  // ── Effects at the top ───────────────────────────────────────────────────

  /** The effects this side can switch. */
  toggles(o: Owner): Toggle[] { return this.h.up(o, 'q') ? TOGGLES : TOGGLES.slice(0, 3); }

  toggle(t: Toggle, on = !this.w?.on[t]): boolean {
    const w = this.w;
    if (!w || !w.formedAt || w.on[t] === on || !this.h.simulates(w.owner) || !this.toggles(w.owner).includes(t)) return false;
    if (on) w.stability -= SWITCH_COST;
    this.setToggle(w, t, on);
    if (t === 'shatter' && on) this.scatter(w);
    this.h.relay(w.owner, `spc-tg:${TOGGLES.indexOf(t)}:${on ? 1 : 0}:${w.stability.toFixed(1)}`);
    if (t === 'shatter' && on) this.sendLitter(w);
    return true;
  }

  private setToggle(w: World, t: Toggle, on: boolean): void {
    w.on[t] = on;
    if (t === 'shatter' && !on) w.litter = [];
    if (t === 'collapse' && on) w.nextSaw = this.h.now + 500;
    this.h.sfx(w.owner, on ? 'ui-toggle-on' : 'ui-toggle-off', w.cx, on ? 1 : 0.7, 0.6);
  }

  private scatter(w: World): void {
    const n = this.h.tesseract(w.owner) ? LITTER_TESSERACT : LITTER, k = w.half - 30;
    w.litter = [];
    for (let i = 0; i < n * 6 && w.litter.length < n; i++) {
      const x = w.cx + (Math.random() * 2 - 1) * k, y = w.cy + (Math.random() * 2 - 1) * k;
      if (w.litter.some((q) => Math.hypot(q.x - x, q.y - y) < 40) || this.h.localBodies().some((f) => Math.hypot(f.x - x, f.y - y) < 48)) continue;
      w.litter.push({ x, y, rot: Math.random() * 1.5, vx: 0, vy: 0, red: w.litter.length % 2 === 0, to: null });
    }
  }

  private sendLitter(w: World): void {
    this.syncAt = this.h.now + SYNC_MS;
    this.h.relay(w.owner, `spc-qb:${w.litter.map((q) => `${Math.round(q.x)},${Math.round(q.y)}`).join(';')}`);
  }

  /** A blast shoves the loose cubes away. */
  kick(x: number, y: number, r: number, v: number): void {
    for (const q of this.w?.litter ?? []) {
      const d = Math.hypot(q.x - x, q.y - y) || 1;
      if (d < r) { q.vx += ((q.x - x) / d) * v * (1 - d / r); q.vy += ((q.y - y) / d) * v * (1 - d / r); }
    }
  }

  /** Blitzed: the saw nearest here comes apart into shrapnel. */
  burstSawNear(x: number, y: number, r: number): boolean {
    const w = this.w;
    const saw = w?.saws.find((q) => Math.hypot(q.x - x, q.y - y) <= SAW_R + r);
    if (!w || !saw) return false;
    this.burst(w, saw);
    this.h.relay(w.owner, `spc-sx:${saw.id}:${Math.round(saw.x)}:${Math.round(saw.y)}`);
    return true;
  }

  private burst(w: World, saw: Saw): void {
    w.saws = w.saws.filter((q) => q !== saw);
    for (let i = 0; i < SAW_SHARDS; i++) this.shard(w, saw.x, saw.y, (i / SAW_SHARDS) * Math.PI * 2 + 0.2, 520, 520, SAW_SHARD_DMG, i);
    this.h.sfx(w.owner, 'crystal-shatter', saw.x, 1.3, 0.8);
  }

  private shard(w: World, x: number, y: number, a: number, v: number, ms: number, dmg: number, i: number): void {
    w.shards.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, born: this.h.now, until: this.h.now + ms, dmg, red: i % 2 === 0, struck: new Set() });
  }

  // ── The mouse and the number keys ────────────────────────────────────────

  private chipAt(i: number, n: number): Pt {
    const cx = this.h.api.width / 2, total = n * CHIP_W + (n - 1) * CHIP_GAP;
    return { x: cx - total / 2 + i * (CHIP_W + CHIP_GAP), y: this.h.stripTop() + 22 };
  }

  /** Our world: a press on an effect or a cube outside is not a stab. */
  capturesPointer(p: Phaser.Input.Pointer): boolean {
    // The arena clears the button's bit once a press is ours, so a hold is read from when it went down and came up.
    const down = p.leftButtonDown() || (this.captured && p.downTime > p.upTime), press = down && !this.wasDown;
    this.wasDown = down;
    const w = this.w;
    if (!w || w.owner !== 'player' || !w.formedAt || !this.h.alive(this.h.fighter('player'))) { this.captured = false; return false; }
    if (!down) { if (w.held) this.drop(w); this.captured = false; return false; }
    if (!press) return this.captured;
    const cam = this.h.api.scene.cameras.main, sx = p.worldX - cam.scrollX, sy = p.worldY - cam.scrollY;
    const list = this.toggles('player');
    for (let i = 0; i < list.length; i++) {
      const c = this.chipAt(i, list.length);
      if (sx < c.x || sx > c.x + CHIP_W || sy < c.y || sy > c.y + CHIP_H) continue;
      this.toggle(list[i]);
      return (this.captured = true);
    }
    if (!w.sit) {
      const big = w.bigs.find((q) => this.h.now >= q.restUntil && Math.abs(q.x - p.worldX) < BIG_HALF + 8 && Math.abs(q.y - p.worldY) < BIG_HALF + 8);
      if (big) { w.held = big; big.auto = null; this.h.sfx('player', 'status-slow', big.x, 1.4, 0.4); return (this.captured = true); }
    }
    return false;
  }

  private drop(w: World): void { w.held = null; }

  /** 1 to 4. */
  handleKeys(): void {
    const kb = this.h.api.scene.input.keyboard;
    if (!this.formed || !kb) return;
    const { KeyCodes } = Phaser.Input.Keyboard;
    if (!this.keys.length) this.keys = [KeyCodes.ONE, KeyCodes.TWO, KeyCodes.THREE, KeyCodes.FOUR].map((k) => kb.addKey(k));
    this.toggles('player').forEach((t, i) => { if (Phaser.Input.Keyboard.JustDown(this.keys[i])) this.toggle(t); });
  }

  // ── Frame ────────────────────────────────────────────────────────────────

  update(dt: number): void {
    this.restoreWalls();
    this.tickFlights(dt);
    const w = this.w, h = this.h, now = h.now;
    if (!w) return;
    const f = h.fighter(w.owner);
    if (!h.alive(f)) { this.end(); return; }
    if (!w.formedAt) {
      if (!f.netGhost) (f.body as Body | null)?.setVelocity(0, 0);
      f.isInvincible = true;
      if (now - w.born >= PORTAL_MS) this.form(w);
      return;
    }
    // Size, and the bill.
    const want = w.base * (w.on.cut ? CUT_SIZE : 1);
    if (Math.abs(want - w.half) > 0.2) { w.half += (want - w.half) * Math.min(1, dt * 7); this.moveWalls(w); }
    this.tickSit(w, f);
    if (!w.sit) w.stability -= dt * TOGGLES.reduce((n, t) => n + (w.on[t] ? DRAINS[t] : 0), DRAIN);
    if (w.stability <= (h.simulates(w.owner) ? 0 : -25)) { this.end(); return; }
    const free = !!w.sit || (w.global && h.walksVoid(w.owner));
    if (free !== this.loose.has(f)) { this.setLoose(f, free); if (free) this.loose.add(f); else this.loose.delete(f); }
    this.tickLitter(w, dt);
    this.tickSaws(w, dt);
    this.tickShards(w, dt);
    this.tickBigs(w, dt);
    this.tickAura(w, dt, f);
    w.walls = w.walls.filter((q) => now - q.born < 420);
  }

  /** On the throne, then down off it in an arc. */
  private tickSit(w: World, f: Fighter): void {
    const s = w.sit;
    if (!s) return;
    const e = this.h.now - s.at;
    f.isInvincible = true;
    if (e < SIT_MS) { if (!f.netGhost) this.h.place(f, s.from.x, s.from.y - 6); return; }
    const k = Math.min(1, (e - SIT_MS) / HOP_MS);
    if (!f.netGhost) this.h.place(f, s.from.x + (s.to.x - s.from.x) * k, s.from.y + (s.to.y - s.from.y) * k - Math.sin(k * Math.PI) * 46);
    if (k < 1) return;
    w.sit = null;
    this.letBeHit();
    this.h.sfx(w.owner, 'land', s.to.x, 0.8, 0.6);
  }

  /** Keep everyone who came through inside. Called with the kit's other walls. */
  holdIn(f: Fighter): void {
    const w = this.w;
    if (!w || !w.formedAt) return;
    if (f === this.h.fighter(w.owner) && (w.sit || (w.global && this.h.walksVoid(w.owner)))) return;
    if (!this.canMove(f)) return;
    const r = this.h.bodyR(f);
    if (!w.global) {
      const mine = f === this.h.fighter(w.owner) || this.h.movable(w.owner).includes(f);
      if (!mine) return;
      if (Math.abs(f.x - w.cx) < w.half && Math.abs(f.y - w.cy) < w.half) w.members.add(f);
      if (!w.members.has(f) && f !== this.h.fighter(w.owner)) return;
    }
    const p = this.held(w, f.x, f.y, r);
    if (p.x !== f.x || p.y !== f.y) f.setPosition(p.x, p.y);
  }

  private tickLitter(w: World, dt: number): void {
    if (!w.litter.length) return;
    const h = this.h, mine = h.simulates(w.owner);
    const everyone = new Set<Fighter>([h.api.player, h.api.npc, ...h.api.enemies]);
    for (const q of w.litter) {
      if (q.to) { const k = Math.min(1, dt * 12); q.x += (q.to.x - q.x) * k; q.y += (q.to.y - q.y) * k; }
      q.x += q.vx * dt; q.y += q.vy * dt;
      q.rot += (q.vx + q.vy) * dt * 0.01;
      const f = Math.exp(-3 * dt);
      q.vx *= f; q.vy *= f;
      for (const b of everyone) {
        if (!h.alive(b) || b.forceInvisible) continue;
        const r = h.bodyR(b) * 0.9 + LITTER_HALF, dx = q.x - b.x, dy = q.y - b.y, d = Math.hypot(dx, dy) || 1;
        if (d >= r) continue;
        // The cube gives way; what it cannot give (it is against something) is taken out of the body below.
        q.x += (dx / d) * (r - d); q.y += (dy / d) * (r - d);
        q.vx += (dx / d) * 90 * dt * 10; q.vy += (dy / d) * 90 * dt * 10;
      }
    }
    for (let i = 0; i < w.litter.length; i++) for (let j = i + 1; j < w.litter.length; j++) {
      const a = w.litter[i], b = w.litter[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, gap = LITTER_HALF * 2 + 2 - d;
      if (gap > 0) { a.x -= (dx / d) * gap / 2; a.y -= (dy / d) * gap / 2; b.x += (dx / d) * gap / 2; b.y += (dy / d) * gap / 2; }
    }
    for (const q of w.litter) {
      const p = this.held(w, q.x, q.y, LITTER_HALF + 1);
      if (p.x !== q.x) q.vx *= -0.5;
      if (p.y !== q.y) q.vy *= -0.5;
      q.x = p.x; q.y = p.y;
    }
    if (mine && h.now >= this.syncAt && w.litter.some((q) => Math.abs(q.vx) + Math.abs(q.vy) > 6)) this.sendLitter(w);
  }

  private tickSaws(w: World, dt: number): void {
    const h = this.h, now = h.now;
    if (w.on.collapse && h.simulates(w.owner) && !w.sit && now >= w.nextSaw) {
      w.nextSaw = now + SAW_EVERY * (0.8 + Math.random() * 0.4);
      const a = Math.random() * Math.PI * 2, off = (Math.random() - 0.5) * w.half * 0.5, c = Math.cos(a), s = Math.sin(a), d = w.half * 1.5 + 30;
      const saw: Saw = { id: ++this.sawIds, x: w.cx - c * d - s * off, y: w.cy - s * d + c * off, vx: c * SAW_SPEED, vy: s * SAW_SPEED, red: Math.random() < 0.5 };
      w.saws.push(saw);
      h.relay(w.owner, `spc-sw:${saw.id}:${Math.round(saw.x)}:${Math.round(saw.y)}:${Math.round(saw.vx)}:${Math.round(saw.vy)}`);
      h.sfx(w.owner, 'slash', saw.x, 0.6, 0.5);
    }
    const self = h.fighter(w.owner), foes = h.targetsOf(w.owner);
    for (const q of w.saws) {
      q.x += q.vx * dt; q.y += q.vy * dt;
      for (const t of h.alive(self) && !w.sit ? [self, ...foes] : foes) {
        const r = h.bodyR(t) + SAW_R, dx = t.x - q.x, dy = t.y - q.y, d = Math.hypot(dx, dy) || 1;
        if (d >= r || (t === self && self.isInvincible)) continue;
        if (this.canMove(t)) t.setPosition(t.x + (dx / d) * (r - d) * 0.5, t.y + (dy / d) * (r - d) * 0.5);
        if (now < (this.sawTicks.get(t) ?? 0) || !h.simulates(w.owner)) continue;
        this.sawTicks.set(t, now + SAW_TICK_MS);
        if (t === self) t.takeDamage(SAW_DMG, { sourceX: q.x, sourceY: q.y });
        else h.hit(w.owner, t, SAW_DMG);
        h.sfx(w.owner, 'slash', q.x, 1.6, 0.4);
      }
    }
    const far = w.half * 1.5 + 70;
    w.saws = w.saws.filter((q) => Math.hypot(q.x - w.cx, q.y - w.cy) < far || q.vx * (w.cx - q.x) + q.vy * (w.cy - q.y) > 0);
  }

  private tickShards(w: World, dt: number): void {
    const h = this.h, now = h.now, foes = w.shards.length ? h.targetsOf(w.owner) : [];
    for (const q of w.shards) {
      q.x += q.vx * dt; q.y += q.vy * dt;
      for (const t of foes) {
        if (q.struck.has(t) || Math.hypot(t.x - q.x, t.y - q.y) > h.bodyR(t) + 7) continue;
        q.struck.add(t);
        h.hit(w.owner, t, q.dmg);
      }
    }
    w.shards = w.shards.filter((q) => now < q.until);
  }

  private tickAura(w: World, dt: number, f: Fighter): void {
    if (!w.on.domination || w.sit) { w.auraTick = 0; return; }
    w.auraTick += dt * 1000;
    if (w.auraTick < AURA_TICK_MS) return;
    w.auraTick -= AURA_TICK_MS;
    for (const t of this.h.targetsOf(w.owner)) if (Math.hypot(t.x - f.x, t.y - f.y) <= AURA_R + this.h.bodyR(t)) this.h.hit(w.owner, t, AURA_DMG);
  }

  // ── The cubes outside (Q+) ───────────────────────────────────────────────

  private tickBigs(w: World, dt: number): void {
    if (!w.bigs.length) return;
    const h = this.h, now = h.now, mine = h.simulates(w.owner), ptr = h.api.pointer;
    for (const q of w.bigs) {
      const ox = q.x, oy = q.y;
      if (!mine) {
        const g = q.to ?? { x: q.homeX, y: q.homeY }, k = Math.min(1, dt * 14);
        q.x += (g.x - q.x) * k; q.y += (g.y - q.y) * k;
        continue;
      }
      if (w.held === q) {
        const a = Math.atan2(ptr.worldY - q.y, ptr.worldX - q.x), v = Math.min(BIG_MAX_V, Math.hypot(ptr.worldX - q.x, ptr.worldY - q.y) * 15);
        q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v;
      } else if (q.auto) this.steer(w, q, q.auto);
      else {
        const k = Math.exp(-2.6 * dt), pull = now < q.restUntil ? 3 : 7;
        q.vx = q.vx * k + (q.homeX - q.x) * pull * dt; q.vy = q.vy * k + (q.homeY - q.y) * pull * dt;
      }
      q.x += q.vx * dt; q.y += q.vy * dt;
      this.meetWall(w, q, ox, oy);
    }
    if (mine && now >= this.bigSyncAt && w.bigs.some((q) => Math.abs(q.vx) + Math.abs(q.vy) > 25)) {
      this.bigSyncAt = now + SYNC_MS;
      h.relay(w.owner, `spc-bg:${w.bigs.map((q) => `${Math.round(q.x)},${Math.round(q.y)}`).join(';')}`);
    }
  }

  /** A cube cannot come in. Fast enough, the wall it hits goes off on the other side. */
  private meetWall(w: World, q: Big, ox: number, oy: number): void {
    const k = w.half + BIG_HALF, dx = q.x - w.cx, dy = q.y - w.cy;
    const lx = Phaser.Math.Clamp(q.x, 30, this.h.api.width - 30), ly = Phaser.Math.Clamp(q.y, 30, this.h.api.height - 30);
    if (Math.abs(dx) >= k || Math.abs(dy) >= k) {
      if (!this.sweptIn(w, ox, oy, q, k)) { q.x = lx; q.y = ly; return; }
    }
    // The side it came from: whichever axis was clear a frame ago, or the shallower way out.
    const wasX = Math.abs(ox - w.cx) >= k - 1, wasY = Math.abs(oy - w.cy) >= k - 1;
    const alongX = wasX !== wasY ? wasX : k - Math.abs(dx) < k - Math.abs(dy);
    const side: WallSide = alongX ? (ox < w.cx ? 'l' : 'r') : oy < w.cy ? 't' : 'b', n = INWARD[side];
    const speed = q.vx * n.x + q.vy * n.y;
    if (alongX) q.x = w.cx - n.x * k; else q.y = w.cy - n.y * k;
    if (speed < SLAM_V || this.h.now < q.restUntil) { if (alongX) q.vx = 0; else q.vy = 0; return; }
    if (w.held === q) this.drop(w);
    q.auto = null;
    q.restUntil = this.h.now + BIG_REST_MS;
    q.vx = n.x ? -n.x * 340 : q.vx * 0.3; q.vy = n.y ? -n.y * 340 : q.vy * 0.3;
    const at = alongX ? Phaser.Math.Clamp(q.y, w.cy - w.half, w.cy + w.half) : Phaser.Math.Clamp(q.x, w.cx - w.half, w.cx + w.half);
    const struck = this.slam(w, side, at, null);
    w.stability -= SLAM_COST;
    this.h.relay(w.owner, `spc-sl:${side}:${Math.round(at)}:${struck ? 1 : 0}:${q.i}:${w.stability.toFixed(1)}`);
  }

  /** Did this step carry it over the edge and out again (a fast throw past a corner)? */
  private sweptIn(w: World, ox: number, oy: number, q: Big, k: number): boolean {
    for (let i = 1; i < 5; i++) {
      const x = ox + ((q.x - ox) * i) / 5, y = oy + ((q.y - oy) * i) / 5;
      if (Math.abs(x - w.cx) < k && Math.abs(y - w.cy) < k) { q.x = x; q.y = y; return true; }
    }
    return false;
  }

  /** The wall bursts inward, and whoever stood by it is thrown across the world. `told`: the owner's word on whether we were hit. */
  private slam(w: World, side: WallSide, at: number, told: boolean | null): boolean {
    const h = this.h, n = INWARD[side], now = h.now, base = Math.atan2(n.y, n.x);
    const wx = n.x ? w.cx - n.x * w.half : at, wy = n.y ? w.cy - n.y * w.half : at;
    w.walls.push({ side, at, born: now });
    for (let i = 0; i < SLAM_SHARDS; i++) {
      const k = (i / (SLAM_SHARDS - 1)) * 2 - 1;
      this.shard(w, wx + Math.abs(n.y) * k * 70, wy + Math.abs(n.x) * k * 70, base + k * 0.7, 600, 430, SLAM_SHARD_DMG, i);
    }
    h.api.scene.cameras.main.shake(340, 0.016);
    h.sfx(w.owner, 'stone-slam', wx, 0.6, 1);
    h.sfx(w.owner, 'explosion-large', wx, 1.1, 0.7);
    this.kick(wx, wy, 190, 620);
    let any = false;
    for (const t of told === null ? h.targetsOf(w.owner) : told ? h.movable(w.owner) : []) {
      const depth = n.x ? (t.x - wx) * n.x : (t.y - wy) * n.y, along = Math.abs((n.x ? t.y : t.x) - at);
      if (told === null && (depth > SLAM_DEPTH + h.bodyR(t) || depth < -20 || along > SLAM_ALONG + h.bodyR(t))) continue;
      any = true;
      h.hit(w.owner, t, SLAM_DMG);
      const far = Math.max(0, w.half * 2 - depth - h.bodyR(t));
      if (h.alive(t)) this.flights.set(t, { nx: n.x, ny: n.y, until: now + (far / SLAM_LAUNCH) * 1000 + 30, landed: false });
    }
    return any;
  }

  /** Thrown bodies cross the world and hit the far wall. Only their own machine moves them; only ours hurts them. */
  private tickFlights(dt: number): void {
    const h = this.h, now = h.now;
    for (const [f, q] of this.flights) {
      const w = this.w;
      if (!h.alive(f) || !w) { this.flights.delete(f); continue; }
      const body = f.body as Body | null;
      if (this.canMove(f)) {
        body?.setVelocity(0, 0);
        const p = this.held(w, f.x + q.nx * SLAM_LAUNCH * dt, f.y + q.ny * SLAM_LAUNCH * dt, h.bodyR(f));
        f.setPosition(p.x, p.y);
      }
      if (now < q.until) continue;
      this.flights.delete(f);
      h.hit(w.owner, f, SLAM_WALL_DMG);
      h.stun(f, SLAM_STUN_MS, w.owner);
      w.walls.push({ side: q.nx > 0 ? 'r' : q.nx < 0 ? 'l' : q.ny > 0 ? 'b' : 't', at: q.nx ? f.y : f.x, born: now });
      h.sfx(w.owner, 'stone-slam', f.x, 1, 0.8);
      h.api.scene.cameras.main.shake(180, 0.01);
    }
  }

  /** A bot's throw: round to the outside of that wall, then straight at it. */
  private steer(w: World, q: Big, a: NonNullable<Big['auto']>): void {
    const n = INWARD[a.side], k = w.half + BIG_HALF, gx = n.x ? w.cx - n.x * (k + 70) : a.at, gy = n.y ? w.cy - n.y * (k + 70) : a.at;
    if (a.charging) { q.vx = n.x * 1150; q.vy = n.y * 1150; return; }
    // Round the corner first when the world is in the way.
    const clear = (q.x - w.cx) * -n.x + (q.y - w.cy) * -n.y > k + 10;
    const out = n.x ? { x: gx, y: q.y } : { x: q.x, y: gy }, t = clear ? { x: gx, y: gy } : out;
    const d = Math.hypot(t.x - q.x, t.y - q.y) || 1, v = Math.min(760, d * 12);
    q.vx = ((t.x - q.x) / d) * v; q.vy = ((t.y - q.y) / d) * v;
    if (clear && d < 14) a.charging = true;
  }

  /** The wall the target is standing by, if a slam there would catch it. */
  slamSpot(t: Fighter): { side: WallSide; at: number } | null {
    const w = this.w;
    if (!w || !w.formedAt) return null;
    const ds: [WallSide, number, number][] = [['l', t.x - (w.cx - w.half), t.y], ['r', w.cx + w.half - t.x, t.y], ['t', t.y - (w.cy - w.half), t.x], ['b', w.cy + w.half - t.y, t.x]];
    const best = ds.sort((a, b) => a[1] - b[1])[0];
    return best[1] < SLAM_DEPTH * 0.9 ? { side: best[0], at: best[2] } : null;
  }

  /** The bot's turn at the world: what to switch on, and when to throw a cube. */
  bot(t: Fighter, dist: number, blitzReady: boolean): void {
    const w = this.w, h = this.h;
    if (!w || w.owner !== 'npc' || !w.formedAt || w.sit) return;
    const age = h.now - w.formedAt, level = h.api.npcLevel;
    // Small world, more walls to blitz; the sword aura only while it can reach; everything off when nearly spent.
    const thrifty = w.stability < 14;
    this.toggle('cut', age > 1500 && !thrifty);
    this.toggle('shatter', level >= 2 && age > 2600 && !thrifty && (w.on.shatter || blitzReady));
    this.toggle('collapse', level >= 4 && age > 4000 && w.stability > 30);
    this.toggle('domination', level >= 2 && !thrifty && dist < (w.on.domination ? 170 : 110));
    if (!w.bigs.length || h.now < w.botSlam || w.stability < 12 || w.bigs.some((q) => q.auto)) return;
    const spot = this.slamSpot(t), n = spot && INWARD[spot.side];
    if (!spot || !n) return;
    const big = w.bigs.filter((q) => h.now >= q.restUntil).sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0];
    if (!big) return;
    big.auto = { ...spot, charging: false };
    w.botSlam = h.now + BOT_SLAM_MS * (level >= 4 ? 1 : 1.6);
  }

  // ── Online ───────────────────────────────────────────────────────────────

  /** The other machine's word. `flip` turns a mirrored arena round; a co-op ally shares ours. */
  replay(parts: string[], flip: boolean): boolean {
    const w = this.w?.owner === 'npc' ? this.w : null, W = this.h.api.width;
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const mx = (x: number): number => (flip ? W - x : x);
    const spots = (s: string): Pt[] => (s ? s.split(';').map((q) => { const [x, y] = q.split(',').map(Number); return { x: mx(x || 0), y: y || 0 }; }) : []);
    switch (parts[0]) {
      case 'spc-tg':
        if (!w) return true;
        w.stability = n(3);
        if (TOGGLES[n(1)]) this.setToggle(w, TOGGLES[n(1)], n(2) === 1);
        return true;
      case 'spc-qb': {
        if (!w || !w.on.shatter) return true;
        const at = spots(parts[1] ?? '');
        if (at.length !== w.litter.length) w.litter = at.map((p, i) => ({ ...p, rot: i, vx: 0, vy: 0, red: i % 2 === 0, to: null }));
        else w.litter.forEach((q, i) => { q.to = at[i]; });
        return true;
      }
      case 'spc-sw':
        w?.saws.push({ id: n(1), x: mx(n(2)), y: n(3), vx: flip ? -n(4) : n(4), vy: n(5), red: n(1) % 2 === 0 });
        return true;
      case 'spc-sx': {
        const saw = w?.saws.find((q) => q.id === n(1));
        if (w && saw) { saw.x = mx(n(2)); saw.y = n(3); this.burst(w, saw); }
        return true;
      }
      case 'spc-bg':
        if (w) spots(parts[1] ?? '').forEach((p, i) => { if (w.bigs[i]) w.bigs[i].to = p; });
        return true;
      case 'spc-sl': {
        if (!w) return true;
        const side = parts[1] as WallSide;
        if (!INWARD[side]) return true;
        const at = side === 't' || side === 'b' ? mx(n(2)) : n(2);
        this.slam(w, flip ? FLIP[side] : side, at, flip ? n(3) === 1 : false);
        w.stability = n(5);
        return true;
      }
      case 'spc-end':
        if (w) this.end(false);
        return true;
      default: return false;
    }
  }

  // ── Drawing ──────────────────────────────────────────────────────────────

  draw(t: number): void {
    const { w, closing, h } = this, now = h.now, { scene } = h.api;
    if (closing && now - closing.born > CLOSE_MS) this.closing = null;
    if (!w && !this.closing) { if (this.backGfx) this.dropGfx(); return; }
    this.backGfx ??= scene.add.graphics().setDepth(0.6);
    this.airGfx ??= scene.add.graphics().setDepth(7.2);
    this.hudGfx ??= scene.add.graphics().setDepth(21).setScrollFactor(0);
    const [bg, ag, hud] = [this.backGfx, this.airGfx, this.hudGfx];
    bg.clear(); ag.clear(); hud.clear();
    if (this.closing) drawWorldBreak(ag, h.col(this.closing.owner), this.closing.box, (now - this.closing.born) / CLOSE_MS);
    if (!w) return;
    const col = h.col(w.owner);
    if (!w.formedAt) {
      const k = Math.min(1, (now - w.born) / PORTAL_MS);
      const reach = w.global ? Math.hypot(h.api.width, h.api.height) : LOCAL_REACH;
      drawEyehole(ag, col, w.px, w.py, 20 + (reach - 20) * k ** 3, k, t);
      return;
    }
    const box = this.box()!;
    drawWorld(bg, col, box, w.global ? { l: 0, t: 0, r: h.api.width, b: h.api.height } : null, t, w.stability / STABILITY_MAX, w.walls.map((q) => ({ ...q, k: (now - q.born) / 420 })));
    if (h.up(w.owner, 'q')) drawThrone(bg, col, this.throneAt(w).x, this.throneAt(w).y, t);
    for (const q of w.bigs) drawBigCube(ag, col, q.x, q.y, BIG_HALF, q.red, w.held === q, now < q.restUntil, t + q.i);
    for (const q of w.litter) drawLitter(bg, col, q.x, q.y, LITTER_HALF, q.rot, q.red);
    for (const q of w.saws) drawSaw(ag, col, q.x, q.y, SAW_R, t, q.red);
    for (const q of w.shards) drawShard(ag, col, q.x, q.y, Math.atan2(q.vy, q.vx), q.red, Math.min(1, (q.until - now) / 160));
    const f = h.fighter(w.owner);
    if (w.on.domination && !w.sit && h.alive(f)) drawSwordAura(ag, col, f.x, f.y, AURA_R, SWORDS, t);
    // White, for a moment: this is the far side of the eyehole.
    const flash = 1 - (now - w.formedAt) / 380;
    if (flash > 0 && w.global) { ag.fillStyle(col(0xfdf7f7), flash); ag.fillRect(0, 0, h.api.width, h.api.height); }
    this.drawHud(hud, w, col, t);
  }

  private drawHud(g: Phaser.GameObjects.Graphics, w: World, col: SpaceColorFn, t: number): void {
    const cx = this.h.api.width / 2, top = this.h.stripTop(), list = this.toggles(w.owner);
    const ptr = this.h.api.pointer, cam = this.h.api.scene.cameras.main, px = ptr.worldX - cam.scrollX, py = ptr.worldY - cam.scrollY;
    const chips: ChipState[] = list.map((id, i) => {
      const c = this.chipAt(i, list.length);
      return { ...c, w: CHIP_W, h: CHIP_H, on: w.on[id], hot: w.owner === 'player' && px >= c.x && px <= c.x + CHIP_W && py >= c.y && py <= c.y + CHIP_H };
    });
    drawStabilityBar(g, col, cx - BAR_W / 2, top, BAR_W, 15, Phaser.Math.Clamp(w.stability / STABILITY_MAX, 0, 1), chips, t);
    if (!this.texts.length) {
      const mk = (x: number, y: number, s: string, size: number): Phaser.GameObjects.Text => this.h.api.scene.add.text(x, y, s, {
        fontFamily: 'Arial Black, Arial', fontSize: `${size}px`, color: '#ffffff', stroke: '#24060a', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(21.1).setScrollFactor(0);
      this.texts.push(mk(cx, top + 7.5, 'STABILITY', 10));
      list.forEach((id, i) => this.texts.push(mk(chips[i].x + CHIP_W / 2 + 11, chips[i].y + CHIP_H / 2, `${w.owner === 'player' ? `${i + 1}  ` : ''}${id[0].toUpperCase()}${id.slice(1)}`, 11)));
    }
  }
}
