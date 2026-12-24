import Phaser from 'phaser';
import { Fighter, DamageOpts, splashOf } from '../../entities/Fighter';
import { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { STONE, StoneAvatar, StoneColorFn } from './StoneVisuals';
import {
  drawCatacombGlow, drawCeilingCrumbs, drawDragPreview, drawDust, drawGeyser, drawLobRock, drawQuake,
  drawShatter, drawSlab, drawSplash, drawStalactite, drawStatue, drawStoneFloor,
} from './StoneForceVisuals';

/** Stone's floor sits this far above the bottom of the view: clear of the ability tray (56px tall). */
const FLOOR_CLEAR = 64;

/**
 * Stone — the shaman under Stone Force. Stone alone of every element lives side-on: gravity pulls
 * them to the bottom of the arena, Space jumps, they climb the side walls and hang from the top.
 * Everything Stone throws falls too, and hits harder the further it fell:
 *
 *   Click  Lob            — a rock thrown toward the cursor that gravity drags down.
 *   E      Rock Formation — hold E and drag: a stone slab to stand on that soaks up shots.
 *   R      Statue         — turn to stone and slam straight down; the impact grows with the drop.
 *   F      Earth-rend     — a geyser out of the surface beneath you: it launches you, and
 *                           anything that falls onto it (rocks, stalactites, statues) bounces.
 *   Q      Catacombs      — from the ceiling: stalactites grow, then the whole roof comes down,
 *                           and every slab you made falls with it.
 *
 * The foes stay top-down; only Stone and Stone's rocks obey gravity. Movement runs on the machine
 * that owns the body (`playerVelocity` for the player, `update` after the bot's AI for a local
 * npc). In an Invasion the player walks as usual (the map scrolls) and things fall to the bottom
 * of the screen.
 */

const BOTH: Owner[] = ['player', 'npc'];

export const STONE_ELEMENT_ID = 'stone';
export const STONE_ID = {
  lob: 'stone-lob',
  form: 'stone-form',
  statue: 'stone-statue',
  rend: 'stone-rend',
  cata: 'stone-catacombs',
} as const;

// ── Stone Force (movement) ──────────────────────────────────────────────────
const GRAV = 1700;
const JUMP_V = 720;
/** Letting go of Space while still rising cuts the jump short. */
const JUMP_CUT = 0.5;
const MAX_FALL = 1250;
const COYOTE_MS = 100;
const BUFFER_MS = 130;
const CLIMB_MULT = 0.8;
const HANG_MULT = 0.85;
const WALL_SLIDE = 170;
const WALL_KICK_MS = 170;

// ── Lob ─────────────────────────────────────────────────────────────────────
const LOB_SPEED = 600;
const LOB_GRAV = 1500;
const LOB_R = 11;
const LOB_DMG = 8;
/** Extra damage per pixel the rock fell from the top of its arc. */
const LOB_FALL_DMG = 0.07;
const LOB_MAX = 46;

// ── Rock Formation ──────────────────────────────────────────────────────────
const SLAB_MAX = 3;
const SLAB_LIFE_MS = 20000;
const SLAB_MIN_W = 30;
const SLAB_MAX_W = 260;
const SLAB_MIN_H = 18;
const SLAB_MAX_H = 140;
const SLAB_DEF_W = 140;
const SLAB_DEF_H = 26;
const SLAB_HP = 70;
/** Bigger slabs hold more: +1 hp per this many px². */
const SLAB_HP_AREA = 180;
const DRAG_MAX_MS = 4000;
const SLAB_FALL_DMG = 28;
const SLAB_FALL_DMG_MAX = 48;

// ── Statue ──────────────────────────────────────────────────────────────────
const SLAM_V = 800;
const STATUE_GRAV = 3000;
const STATUE_ARMOR = 0.4;
const STATUE_MAX_MS = 2600;
/** A statue cast on the ground hops this fast first, so it always has some drop. */
const STATUE_HOP = 520;
/** Power = fall / this, clamped. */
const STATUE_FALL_UNIT = 360;
const STATUE_P_MIN = 0.15;
const STATUE_P_MAX = 1.8;
const STATUE_R = 70;
const STATUE_R_PER = 90;
const STATUE_DMG = 12;
const STATUE_DMG_PER = 40;
const STATUE_LIFT = 50;
/** Power of the statue slam in an Invasion (nothing to fall from there). */
const STATUE_FLAT_P = 0.7;

// ── Earth-rend ──────────────────────────────────────────────────────────────
const GEYSER_H = 150;
const GEYSER_W = 50;
const GEYSER_MS = 14400;
const GEYSER_RISE_MS = 220;
const GEYSER_LAUNCH = 1080;
/** Bounce off the water cap: what comes back of the speed it fell in with, plus the jet's kick. */
const GEYSER_REST = 0.72;
const GEYSER_KICK = 240;
/** Upward push inside the column, strongest at the base. */
const GEYSER_JET = 2400;
const GEYSER_DMG = 12;
const GEYSER_LIFT = 90;
const GEYSER_TICK_MS = 500;
const GEYSER_TICK_DMG = 4;
const GEYSER_MAX = 2;

// ── Catacombs ───────────────────────────────────────────────────────────────
const CATA_CHARGE_MS = 1500;
const CATA_SPACING = 64;
const STAL_DMG = 36;
const STAL_FALL_DMG = 0.05;
const STAL_MAX = 64;
const STAL_R = 13;
const CATA_CHUNKS = 8;

// Focuses
/** Skipping Stones: a lobbed rock skips off the ground, harder each time. */
const SKIP_BOUNCES = 2;
const SKIP_DMG = 5;
const SKIP_REST = 0.62;
const SKIP_STATUE_MULT = 0.7;
/** Monolith: the quake comes round a second time. */
const AFTER_MS = 500;
const AFTER_DMG_MULT = 0.6;
const AFTER_R_MULT = 1.3;
const MONOLITH_SLABS = 1;
/** Landslide: a spent slab falls instead of crumbling, and they are spent quickly. */
const LANDSLIDE_LIFE_MS = 6000;
const LANDSLIDE_WARN_MS = 800;
const LANDSLIDE_LOB_MULT = 0.65;

const FX_MS = 560;

type Pt = { x: number; y: number };

interface Slab {
  id: number;
  /** Top-left corner. */
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  born: number;
  seed: number;
  hurtAt: number;
  falling: { vy: number; apexY: number; hit: Set<Fighter>; geysers: Set<number> } | null;
}

type RockKind = 'lob' | 'debris' | 'chunk' | 'stal';

interface Rock {
  kind: RockKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  apexY: number;
  born: number;
  spin: number;
  seed: number;
  /** Stalactite length (the tip hangs this far below `y`). */
  len: number;
  hit: Set<Fighter>;
  /** Geysers this rock is inside (it bounces once on the way into each). */
  geysers: Set<number>;
  /** Waits here before it starts to fall (stalactites let go in a ripple). */
  holdUntil: number;
  /** Skipping Stones: bounces made off the ground. */
  skips: number;
}

interface Geyser { id: number; x: number; base: number; born: number; seed: number; tickAt: number }

interface Statue { startY: number; born: number; geysers: Set<number>; hopping: boolean }

interface Mover {
  vy: number;
  lastY: number | null;
  grounded: boolean;
  hanging: boolean;
  climbing: boolean;
  wallSide: -1 | 0 | 1;
  coyoteUntil: number;
  bufferUntil: number;
  cut: boolean;
  kickVx: number;
  kickUntil: number;
  /** The one wall jump per airtime is spent (back on landing or hanging). */
  wallJumped: boolean;
  slabId: number | null;
  /** Dropping through this slab (S + Space): no landing on it until clear of it. */
  passSlab: number | null;
  geysers: Set<number>;
  statue: Statue | null;
  spaceWas: boolean;
  sWas: boolean;
  /** Frames the body has not moved while it should be falling. */
  still: number;
}

interface Catacomb { start: number; seed: number; spikes: { x: number; len: number; delay: number }[]; erupted: boolean }

interface Fx {
  kind: 'quake' | 'splash' | 'shatter' | 'dust' | 'crumble';
  x: number;
  y: number;
  r: number;
  w: number;
  h: number;
  born: number;
  seed: number;
  ms: number;
}

interface Side {
  slabs: Slab[];
  rocks: Rock[];
  geysers: Geyser[];
  cata: Catacomb | null;
  /** Monolith: second quakes on their way. */
  after: { x: number; y: number; r: number; dmg: number; at: number }[];
  fx: Fx[];
  drag: Pt & { born: number } | null;
  mover: Mover;
  /** Online replica: the statue the other machine is slamming in (drawn only). */
  ghostStatue: number;
}

interface Push { f: Fighter; dx: number; dy: number; born: number; ms: number; done: number }

const makeMover = (): Mover => ({
  vy: 0, lastY: null, grounded: false, hanging: false, climbing: false, wallSide: 0,
  coyoteUntil: 0, bufferUntil: 0, cut: false, kickVx: 0, kickUntil: 0, wallJumped: false, slabId: null, passSlab: null,
  geysers: new Set(), statue: null, spaceWas: false, sWas: false, still: 0,
});

const makeSide = (): Side => ({
  slabs: [], rocks: [], geysers: [], cata: null, after: [], fx: [], drag: null, mover: makeMover(), ghostStatue: 0,
});

interface MoveInput { x: number; up: boolean; down: boolean; jump: boolean; jumpHeld: boolean; drop: boolean }

/** A small deterministic RNG, so both machines grow the same stalactites. */
function rng(seed: number): () => number {
  let s = (Math.floor(seed) % 2147483647) || 1;
  return () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
}

export class StoneKit implements KitModule {
  readonly id = STONE_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: StoneColorFn;
  private readonly ncol: StoneColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private backGfx: Phaser.GameObjects.Graphics | null = null;
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private pushes: Push[] = [];
  private seq = 0;
  private t = 0;
  private dt = 1 / 60;
  /** Bot: where it is trying to get to (`ceiling` = up the nearest wall for the Catacombs). */
  private botPlan: 'none' | 'ceiling' = 'none';
  private botJumpAt = 0;
  private botHangUntil = 0;
  private botDrop = false;
  /** Bot: the slab its next Rock Formation cast should raise (it has no mouse to drag). */
  private botSlab: { x: number; y: number; w: number; h: number } | null = null;

  constructor(api: KitArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): StoneColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private focus(owner: Owner, name: 'skipping' | 'monolith' | 'landslide'): boolean {
    return this.api.hasFocus(owner, `stone-${name}`);
  }
  private slabMax(owner: Owner): number { return this.focus(owner, 'monolith') ? MONOLITH_SLABS : SLAB_MAX; }
  private slabLife(owner: Owner): number { return this.focus(owner, 'landslide') ? LANDSLIDE_LIFE_MS : SLAB_LIFE_MS; }

  private isStone(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === STONE_ELEMENT_ID : this.api.npcElementId === STONE_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private owns(f: Fighter): boolean { return !f.netGhost; }

  /** Stone Force runs for this side's body on this machine. */
  private hasGravity(owner: Owner): boolean {
    if (this.api.isInvasion || !this.isStone(owner) || !this.simulates(owner)) return false;
    const f = this.fighter(owner);
    return this.alive(f) && this.owns(f);
  }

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

  /** Every Stone hit on a body goes through here — and only on the sim that decides it. */
  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: f, sourceX: f.x, sourceY: f.y, ...opts });
  }

  /** The box things fall in: the arena, or in an Invasion the screen (the map scrolls with you). */
  private frame(): { top: number; bottom: number; left: number; right: number } {
    if (this.api.isInvasion) {
      const v = this.api.scene.cameras.main.worldView;
      return { top: v.top, bottom: v.bottom, left: v.left, right: v.right };
    }
    const b = this.api.bounds;
    return { top: b.top, bottom: this.floorTop(), left: b.left, right: b.right };
  }

  /** The top of Stone's floor: raised clear of the ability tray, so the shaman stands in full view. */
  private floorTop(): number {
    const b = this.api.bounds;
    // Not `worldView`: under supersampling it reports the 2× backbuffer, not the logical view.
    const scene = this.api.scene;
    return Math.min(b.bottom, scene.cameras.main.scrollY + scene.scale.height - FLOOR_CLEAR);
  }

  /**
   * Put a body at height y, mid-frame. Stone Force runs after the physics step but before
   * `Body.postUpdate`, which moves the sprite by (position − prevFrame). `setPosition` +
   * `updateFromGameObject` here would throw away this frame's walking and apply the y fix twice
   * (the overshoot then re-snaps every frame and pins the body). So: move the sprite to y, put the
   * body there too, and zero only the pending y delta, leaving the step's x movement to land.
   */
  private placeY(f: Fighter, y: number): void {
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    if (!body) { f.y = y; return; }
    const off = body.prevFrame.y - f.y;
    f.y = y;
    body.position.y = y + off;
    body.prevFrame.y = body.position.y;
    body.updateCenter();
  }

  private push(f: Fighter, dx: number, dy: number, ms: number): void {
    if (!this.owns(f)) return;
    this.pushes = this.pushes.filter((p) => p.f !== f);
    this.pushes.push({ f, dx, dy, born: this.now, ms, done: 0 });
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

  private addFx(owner: Owner, kind: Fx['kind'], x: number, y: number, r = 0, ms = FX_MS, w = 0, h = 0): void {
    this.side(owner).fx.push({ kind, x, y, r, w, h, born: this.now, seed: Math.random() * 10, ms });
  }

  private allSlabs(): Slab[] { return [...this.sides.player.slabs, ...this.sides.npc.slabs]; }
  private allGeysers(): Geyser[] { return [...this.sides.player.geysers, ...this.sides.npc.geysers]; }

  /** How far up a geyser's water reaches right now. */
  private geyserCap(g: Geyser): number {
    const age = this.now - g.born;
    const rise = Math.min(1, age / GEYSER_RISE_MS);
    const fall = Math.min(1, Math.max(0, (GEYSER_MS - age) / 400));
    return g.base - GEYSER_H * rise * fall;
  }

  private inGeyserX(g: Geyser, x: number, r: number): boolean {
    return Math.abs(x - g.x) < GEYSER_W / 2 + r * 0.5;
  }

  /** The top of whatever is beneath (x, footY): a standing slab, or the floor. */
  private surfaceBelow(x: number, footY: number, halfW: number): { y: number; slab: Slab | null } {
    let best: { y: number; slab: Slab | null } = { y: this.frame().bottom, slab: null };
    for (const s of this.allSlabs()) {
      if (s.falling) continue;
      if (x + halfW * 0.6 < s.x || x - halfW * 0.6 > s.x + s.w) continue;
      if (s.y < footY - 4 || s.y >= best.y) continue;
      best = { y: s.y, slab: s };
    }
    return best;
  }

  private slabById(id: number | null): Slab | null {
    if (id === null) return null;
    return this.allSlabs().find((s) => s.id === id) ?? null;
  }

  // ── Stone Force: the side-on body ─────────────────────────────────────────

  /**
   * Which side a formation stands on, for a body pressed against one of its ends: 1 = a slab to the
   * right (pressing right), -1 = to the left (pressing left), 0 = none.
   */
  private slabWallSide(x: number, y: number, r: number, dir: number): -1 | 0 | 1 {
    if (dir === 0) return 0;
    const reach = 8;
    for (const s of this.allSlabs()) {
      if (s.falling || y + r <= s.y + 2 || y - r >= s.y + s.h) continue;
      if (dir > 0 && x + r >= s.x - reach && x <= s.x + reach) return 1;
      if (dir < 0 && x - r <= s.x + s.w + reach && x >= s.x + s.w - reach) return -1;
    }
    return 0;
  }

  /**
   * One frame of Stone Force for a body this machine owns. Returns the velocity to set. Landing on
   * slabs snaps the body onto the top (robust at any frame rate); the floor, ceiling and walls are
   * the arena's own bounds, which the body already collides with.
   */
  private stepMover(owner: Owner, input: MoveInput, speed: number): { vx: number; vy: number } {
    const f = this.fighter(owner);
    const m = this.side(owner).mover;
    const dt = this.dt;
    const now = this.now;
    const fr = this.frame();
    const r = this.bodyR(f);
    const floorY = fr.bottom - r;
    const ceilY = fr.top + r;
    const wl = fr.left + r;
    const wr = fr.right - r;
    const prevY = m.lastY ?? f.y;
    let inp = input;

    // ── Landing on a slab: the foot crossed its top since last frame. ──
    if (m.passSlab !== null) {
      const ps = this.slabById(m.passSlab);
      if (!ps || f.y - r > ps.y + ps.h || f.x + r < ps.x || f.x - r > ps.x + ps.w) m.passSlab = null;
    }
    if (!m.hanging && m.vy >= 0) {
      for (const s of this.allSlabs()) {
        // Already standing on it: re-snapping every frame would undo this frame's walking (physics
        // has already stepped, and setPosition drags the body back to the stale sprite position).
        if (s.falling || s.id === m.passSlab || s.id === m.slabId) continue;
        if (f.x + r * 0.6 < s.x || f.x - r * 0.6 > s.x + s.w) continue;
        if (prevY + r <= s.y + 3 && f.y + r >= s.y - 2) {
          this.placeY(f, s.y - r);
          if (m.statue) { this.statueImpact(owner, f.x, s.y, s); }
          m.slabId = s.id;
          m.vy = 0;
          break;
        }
      }
    }
    // Still on it? (it may have crumbled, fallen, or they walked off the end)
    const on = this.slabById(m.slabId);
    if (on && !on.falling && f.x + r * 0.6 >= on.x && f.x - r * 0.6 <= on.x + on.w && Math.abs(f.y + r - on.y) < 6 && m.vy >= 0) {
      if (Math.abs(f.y + r - on.y) > 0.5) this.placeY(f, on.y - r);
    } else {
      m.slabId = null;
    }
    // The floor sits above the arena's own bottom edge, so it has to hold the body itself.
    if (f.y > floorY) {
      this.placeY(f, floorY);
      if (m.vy > 0 && !m.statue) m.vy = 0;
    }
    const onFloor = f.y >= floorY - 1.5;
    m.grounded = m.slabId !== null || onFloor;
    if (m.grounded) m.coyoteUntil = now + COYOTE_MS;
    if (m.grounded || m.hanging) m.wallJumped = false;
    // S + Space on a slab drops through it.
    if (inp.jump && inp.down && m.slabId !== null && !m.statue) {
      m.passSlab = m.slabId;
      m.slabId = null;
      m.grounded = onFloor;
      this.placeY(f, f.y + 4);
      inp = { ...inp, jump: false };
    }
    if (inp.jump) m.bufferUntil = now + BUFFER_MS;

    let vx = inp.x * speed;
    let vy = m.vy;

    if (m.statue) {
      // ── Statue: dead weight, straight down. ──
      m.hanging = false;
      m.climbing = false;
      vx = 0;
      if (m.statue.hopping) {
        vy += STATUE_GRAV * 0.5 * dt;
        if (vy >= 0) { m.statue.hopping = false; m.statue.startY = f.y; }
      } else {
        vy = Math.max(vy + STATUE_GRAV * dt, SLAM_V);
      }
      // Falling onto a foe crushes them: that is the landing.
      if (!m.statue.hopping && vy > 0) {
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - f.x, t.y - f.y) > r + this.bodyR(t) || t.y < f.y) continue;
          this.statueImpact(owner, f.x, f.y + r, null);
          vy = -180;
          break;
        }
      }
      if (m.statue && onFloor && !m.statue.hopping && vy > 0) {
        this.statueImpact(owner, f.x, fr.bottom, null);
        vy = 0;
      }
    } else if (m.hanging) {
      // ── Hanging from the top: shuffle along it; S or Space lets go. ──
      if (inp.drop || f.y > ceilY + 6) {
        m.hanging = false;
        vy = 80;
      } else {
        vx = inp.x * speed * HANG_MULT;
        vy = -60; // pressed into the ceiling: the world bound holds them there
      }
    } else {
      const atL = f.x <= wl + 1.5;
      const atR = f.x >= wr - 1.5;
      m.wallSide = atL ? -1 : atR ? 1 : 0;
      const into = (atL && inp.x < 0) || (atR && inp.x > 0);
      // A formation's side is a wall to kick off too (only kicked off, never climbed or slid down).
      const slabSide = into ? 0 : this.slabWallSide(f.x, f.y, r, inp.x);
      m.climbing = false;
      if (m.grounded && vy >= 0) vy = 0;
      if (now < m.bufferUntil && now < m.coyoteUntil) {
        // ── Jump ──
        vy = -JUMP_V;
        m.bufferUntil = 0;
        m.coyoteUntil = 0;
        m.cut = false;
        m.slabId = null;
        this.sfx(owner, 'whoosh', f.x, 1.5, 0.2);
      } else if (into && inp.up) {
        // ── Climbing the side wall ──
        vy = -speed * CLIMB_MULT;
        m.climbing = true;
      } else if ((into || slabSide !== 0) && !m.grounded && !m.wallJumped && now < m.bufferUntil) {
        // ── Wall jump (once per airtime): kick off away from the wall ──
        vy = -JUMP_V * 0.95;
        m.kickVx = -(into ? m.wallSide : slabSide) * speed * 1.1;
        m.kickUntil = now + WALL_KICK_MS;
        m.bufferUntil = 0;
        m.cut = false;
        m.wallJumped = true;
        this.sfx(owner, 'whoosh', f.x, 1.7, 0.18);
      } else if (!m.grounded) {
        vy = Math.min(MAX_FALL, vy + GRAV * dt);
        if (into && vy > WALL_SLIDE) vy = WALL_SLIDE;
        if (vy < 0 && !inp.jumpHeld && !m.cut) { vy *= JUMP_CUT; m.cut = true; }
      }
      if (now < m.kickUntil) vx = m.kickVx;
      // Reaching the top: grab hold (unless they are holding S).
      if (f.y <= ceilY + 1.5 && vy <= 0 && !inp.down) {
        m.hanging = true;
        m.climbing = false;
        vy = -60;
        this.sfx(owner, 'stone-slam', f.x, 1.8, 0.2);
      }
      // Falling off the floor's edge never happens, but the floor stops the fall.
      if (onFloor && vy > 0) vy = 0;
    }

    // ── Geysers: a bounce off the water cap, then the jet's lift inside. ──
    for (const g of this.allGeysers()) {
      const cap = this.geyserCap(g);
      const inX = this.inGeyserX(g, f.x, r);
      const foot = f.y + r;
      const inside = inX && foot > cap && f.y - r < g.base;
      if (!inside) { m.geysers.delete(g.id); continue; }
      m.slabId = null;
      if (!m.geysers.has(g.id)) {
        m.geysers.add(g.id);
        const prevFoot = prevY + r;
        if (prevFoot <= cap + 6 && vy > 0 && !(inp.down && !m.statue)) {
          if (m.statue && !m.statue.geysers.has(g.id)) {
            m.statue.geysers.add(g.id);
            this.statueImpact(owner, f.x, cap, null, true);
          }
          vy = -(vy * GEYSER_REST + GEYSER_KICK);
          m.hanging = false;
          this.sfx(owner, 'splash', f.x, 1.1, 0.45);
          this.addFx(owner, 'splash', g.x, cap, 30, 420);
          continue;
        }
      }
      const h = Math.max(0, g.base - foot);
      if (!m.statue) vy -= GEYSER_JET * Math.max(0, 1 - h / GEYSER_H) * dt;
    }

    // Held in the air by something else (a stun, a freeze, a drag): don't bank fall speed meanwhile.
    if (!m.grounded && !m.hanging && Math.abs(f.y - prevY) < 0.01 && Math.abs(m.vy) > 150) m.still++;
    else m.still = 0;
    if (m.still >= 4) { vy = Math.min(vy, 150); m.still = 0; }
    m.vy = vy;
    m.lastY = f.y;
    return { vx, vy };
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: a rock lobbed toward the point. Gravity bends it; the drop sets the damage. */
  doLob(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const x = f.x + Math.cos(ang) * 18;
    const y = f.y + Math.sin(ang) * 18 - 6;
    s.rocks.push(this.makeRock('lob', x, y, Math.cos(ang) * LOB_SPEED, Math.sin(ang) * LOB_SPEED, LOB_R));
    this.avatar(owner)?.play('punch', ang);
    this.sfx(owner, 'whoosh', f.x, 0.8, 0.35);
  }

  private makeRock(kind: RockKind, x: number, y: number, vx: number, vy: number, r: number, len = 0, holdUntil = 0): Rock {
    return {
      kind, x, y, vx, vy, r, apexY: y, born: this.now, spin: Math.random() * Math.PI * 2, seed: Math.random() * 10,
      len, hit: new Set(), geysers: new Set(), holdUntil, skips: 0,
    };
  }

  /**
   * E: Rock Formation. The player holds E and drags; this starts the drag at the cursor (it is
   * finished in `handleInput` when E comes up). The bot raises the slab it planned in `botSlab`.
   */
  doForm(owner: Owner, tx: number, ty: number): void {
    if (!this.simulates(owner)) return; // the owner relays the finished slab
    if (owner === 'player') {
      this.side('player').drag = { x: tx, y: ty, born: this.now };
      this.sfx(owner, 'stone-rise', tx, 1.4, 0.25);
      return;
    }
    const b = this.botSlab ?? { x: tx - SLAB_DEF_W / 2, y: ty - SLAB_DEF_H / 2, w: SLAB_DEF_W, h: SLAB_DEF_H };
    this.botSlab = null;
    this.raiseSlab(owner, b.x, b.y, b.x + b.w, b.y + b.h);
  }

  /** A slab between two corners (any order). A click without a drag raises a standard plank. */
  private raiseSlab(owner: Owner, x1: number, y1: number, x2: number, y2: number): void {
    const s = this.side(owner);
    const fr = this.frame();
    let w = Math.abs(x2 - x1);
    let h = Math.abs(y2 - y1);
    let cx = (x1 + x2) / 2;
    let cy = (y1 + y2) / 2;
    if (w < SLAB_MIN_W && h < SLAB_MIN_H) { w = SLAB_DEF_W; h = SLAB_DEF_H; }
    w = Phaser.Math.Clamp(w, SLAB_MIN_W, SLAB_MAX_W);
    h = Phaser.Math.Clamp(h, SLAB_MIN_H, SLAB_MAX_H);
    cx = Phaser.Math.Clamp(cx, fr.left + w / 2, fr.right - w / 2);
    // Never flush with the ceiling (something has to fit above to stand on it) or below the floor.
    cy = Phaser.Math.Clamp(cy, fr.top + 60 + h / 2, fr.bottom - h / 2);
    this.makeRoom(owner);
    const hp = Math.round(SLAB_HP + (w * h) / SLAB_HP_AREA);
    const slab: Slab = {
      id: ++this.seq, x: cx - w / 2, y: cy - h / 2, w, h, hp, maxHp: hp, born: this.now, seed: Math.random() * 10,
      hurtAt: 0, falling: null,
    };
    s.slabs.push(slab);
    this.addFx(owner, 'dust', cx, slab.y + h, w * 0.6, 500);
    this.sfx(owner, 'stone-rise', cx, 1.0, 0.5);
    this.avatar(owner)?.play('raise');
    const W = this.api.width;
    this.relay(owner, `stn-pf:${Math.round(W - slab.x - w)}:${Math.round(slab.y)}:${Math.round(w)}:${Math.round(h)}`);
  }

  /** Oldest slabs go until there is room for one more. */
  private makeRoom(owner: Owner): void {
    const standing = this.side(owner).slabs.filter((q) => !q.falling);
    for (let i = 0; i <= standing.length - this.slabMax(owner); i++) this.spendSlab(owner, standing[i], false);
  }

  /** A slab broken, timed out or replaced: it crumbles, or under Landslide it comes down whole. */
  private spendSlab(owner: Owner, slab: Slab, loud = true): void {
    if (!this.focus(owner, 'landslide') || slab.falling) { this.crumbleSlab(owner, slab, loud); return; }
    slab.falling = { vy: 0, apexY: slab.y, hit: new Set(), geysers: new Set() };
    this.sfx(owner, 'stone-slam', slab.x + slab.w / 2, 0.7, 0.4);
  }

  private crumbleSlab(owner: Owner, slab: Slab, loud = true): void {
    const s = this.side(owner);
    const i = s.slabs.indexOf(slab);
    if (i < 0) return;
    s.slabs.splice(i, 1);
    this.addFx(owner, 'crumble', slab.x + slab.w / 2, slab.y + slab.h / 2, 0, 600, slab.w, slab.h);
    if (loud) this.sfx(owner, 'stone-slam', slab.x + slab.w / 2, 0.9, 0.5);
  }

  /** R: Statue — turn to stone and slam down. On the ground, hop first so there is always a drop. */
  doStatue(owner: Owner): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    this.sfx(owner, 'stone-rise', f.x, 0.6, 0.55);
    if (!this.simulates(owner)) {
      // Online replica: drawn as a statue until the owner reports the landing (`stn-sl`).
      s.ghostStatue = this.now;
      return;
    }
    if (this.api.isInvasion && owner === 'player') {
      // Nothing to fall from: a heavy stomp where they stand.
      this.addFx(owner, 'dust', f.x, f.y + this.bodyR(f), 40, 400);
      this.statueImpact(owner, f.x, f.y + this.bodyR(f), null, false, STATUE_FLAT_P);
      return;
    }
    const m = s.mover;
    const grounded = m.grounded && !m.hanging;
    m.hanging = false;
    m.climbing = false;
    m.statue = { startY: f.y, born: this.now, geysers: new Set(), hopping: grounded };
    m.vy = grounded ? -STATUE_HOP : Math.max(m.vy, SLAM_V);
    m.slabId = null;
    f.stoneIncomingMult = STATUE_ARMOR;
  }

  /**
   * The statue hits something: an AOE that grows with the drop, flinging rocks up out of it.
   * `mid`: it hit a geyser's cap (it bounces on and lands again later — a second impact).
   */
  private statueImpact(owner: Owner, x: number, y: number, slab: Slab | null, mid = false, power?: number): void {
    const f = this.fighter(owner);
    const m = this.side(owner).mover;
    const fall = m.statue ? Math.max(0, f.y - m.statue.startY) : 0;
    const p = power ?? Phaser.Math.Clamp(fall / STATUE_FALL_UNIT, STATUE_P_MIN, STATUE_P_MAX);
    const r = splashOf(f, STATUE_R + STATUE_R_PER * Math.min(p, 1.4));
    const dmg = (STATUE_DMG + STATUE_DMG_PER * p) * (this.focus(owner, 'skipping') ? SKIP_STATUE_MULT : 1);
    this.addFx(owner, 'quake', x, y, r, 700);
    this.addFx(owner, 'dust', x, y, r * 0.8, 650);
    this.sfx(owner, p > 0.8 ? 'explosion-large' : 'stone-slam', x, 0.8, 0.5 + 0.3 * Math.min(1, p));
    this.api.scene.cameras.main.shake(140 + 120 * Math.min(1, p), 0.004 + 0.006 * Math.min(1, p));
    // Rocks knocked up out of the ground — they come down again, and they hurt.
    this.queueAfter(owner, x, y, r, dmg);
    const n = 3 + Math.round(4 * Math.min(p, 1.2));
    const s = this.side(owner);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      const sp = 380 + Math.random() * 300 * Math.min(1.3, 0.5 + p);
      s.rocks.push(this.makeRock('debris', x + (Math.random() - 0.5) * r * 0.6, y - 8, Math.cos(a) * sp, Math.sin(a) * sp, 6 + Math.random() * 3));
    }
    if (slab) {
      slab.hp -= 30 * p;
      slab.hurtAt = this.now;
      if (slab.hp <= 0) this.spendSlab(this.slabOwner(slab), slab);
    }
    if (this.simulates(owner)) {
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - x, t.y - y) > r + this.bodyR(t)) continue;
        this.hit(owner, t, dmg);
        this.push(t, 0, -(STATUE_LIFT * (0.6 + 0.4 * Math.min(1.5, p))), 260);
      }
      this.api.notifyAoe(x, y, r, owner, dmg);
    }
    const W = this.api.width;
    this.relay(owner, `stn-sl:${Math.round(W - x)}:${Math.round(y)}:${Math.round(p * 100)}:${mid ? 1 : 0}`);
    if (!mid) this.endStatue(owner);
  }

  /** Monolith: the same quake again a moment later, wider and softer. */
  private queueAfter(owner: Owner, x: number, y: number, r: number, dmg: number): void {
    if (!this.focus(owner, 'monolith')) return;
    this.side(owner).after.push({ x, y, r: r * AFTER_R_MULT, dmg: dmg * AFTER_DMG_MULT, at: this.now + AFTER_MS });
  }

  private tickAfter(owner: Owner): void {
    const s = this.side(owner);
    s.after = s.after.filter((q) => {
      if (this.now < q.at) return true;
      this.addFx(owner, 'quake', q.x, q.y, q.r, 700);
      this.addFx(owner, 'dust', q.x, q.y, q.r * 0.8, 650);
      this.sfx(owner, 'stone-slam', q.x, 0.55, 0.6);
      this.api.scene.cameras.main.shake(160, 0.005);
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - q.x, t.y - q.y) <= q.r + this.bodyR(t)) this.hit(owner, t, q.dmg);
      }
      return false;
    });
  }

  private endStatue(owner: Owner): void {
    const m = this.side(owner).mover;
    if (!m.statue) return;
    m.statue = null;
    this.fighter(owner).stoneIncomingMult = 1;
  }

  private slabOwner(slab: Slab): Owner {
    return this.sides.player.slabs.includes(slab) ? 'player' : 'npc';
  }

  /** F: Earth-rend — a geyser out of the surface right under the caster. */
  doRend(owner: Owner): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const r = this.bodyR(f);
    const base = this.api.isInvasion && owner === 'player'
      ? f.y + r
      : this.surfaceBelow(f.x, f.y + r, r).y;
    while (s.geysers.length >= GEYSER_MAX) s.geysers.shift();
    const g: Geyser = { id: ++this.seq, x: f.x, base, born: this.now, seed: Math.random() * 10, tickAt: this.now + GEYSER_TICK_MS };
    s.geysers.push(g);
    this.avatar(owner)?.play('slam', Math.PI / 2);
    this.sfx(owner, 'stone-slam', f.x, 0.7, 0.55);
    this.sfx(owner, 'geyser', f.x, 1.0, 0.6);
    this.addFx(owner, 'quake', g.x, base, 46, 420);
    this.addFx(owner, 'splash', g.x, base, 40, 500);
    // The caster rides it up.
    if (this.hasGravity(owner) && Math.abs(f.y + r - base) < 40) {
      const m = s.mover;
      m.vy = -GEYSER_LAUNCH;
      m.slabId = null;
      m.hanging = false;
      m.geysers.add(g.id);
    }
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (!this.inGeyserX(g, t.x, this.bodyR(t) * 2)) continue;
      if (t.y < base - GEYSER_H - this.bodyR(t) || t.y > base + 40) continue;
      this.hit(owner, t, GEYSER_DMG);
      this.push(t, 0, -GEYSER_LIFT, 300);
    }
  }

  /** Q: Catacombs — from the ceiling. Stalactites grow along the top, then everything falls. */
  doCata(owner: Owner): void {
    if (!this.simulates(owner)) return; // the owner relays the seed
    this.startCata(owner, Math.floor(Math.random() * 1e9), false);
  }

  private startCata(owner: Owner, seed: number, mirrored: boolean): void {
    const s = this.side(owner);
    const fr = this.frame();
    const rand = rng(seed);
    const spikes: Catacomb['spikes'] = [];
    const n = Math.max(4, Math.floor((fr.right - fr.left) / CATA_SPACING));
    const step = (fr.right - fr.left) / n;
    for (let i = 0; i < n; i++) {
      let x = fr.left + step * (i + 0.5) + (rand() - 0.5) * step * 0.5;
      if (mirrored) x = this.api.width - x;
      spikes.push({ x, len: 34 + rand() * 40, delay: rand() * 260 });
    }
    s.cata = { start: this.now, seed, spikes, erupted: false };
    const f = this.fighter(owner);
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'golem-ritual', f.x, 0.9, 0.6);
    this.sfx(owner, 'stone-rise', f.x, 0.5, 0.5);
    this.relay(owner, `stn-q:${seed}`);
  }

  private eruptCata(owner: Owner): void {
    const s = this.side(owner);
    const c = s.cata!;
    c.erupted = true;
    const fr = this.frame();
    const now = this.now;
    for (const sp of c.spikes) {
      s.rocks.push(this.makeRock('stal', sp.x, fr.top, 0, 0, STAL_R, sp.len, now + sp.delay));
    }
    const rand = rng(c.seed + 7);
    for (let i = 0; i < CATA_CHUNKS; i++) {
      let x = fr.left + 30 + rand() * (fr.right - fr.left - 60);
      if (owner === 'npc' && !this.simulates('npc') && this.api.isOnline) x = this.api.width - x;
      s.rocks.push(this.makeRock('chunk', x, fr.top + 8, (rand() - 0.5) * 60, 0, 9 + rand() * 6, 0, now + rand() * 500));
    }
    // Every slab this Stone made comes down with the roof.
    for (const slab of s.slabs) {
      if (!slab.falling) slab.falling = { vy: 0, apexY: slab.y, hit: new Set(), geysers: new Set() };
    }
    this.sfx(owner, 'explosion-large', (fr.left + fr.right) / 2, 0.6, 0.8);
    this.sfx(owner, 'stone-slam', (fr.left + fr.right) / 2, 0.5, 0.8);
    this.api.scene.cameras.main.shake(420, 0.01);
    s.cata = null;
  }

  // ── Per-frame simulation ──────────────────────────────────────────────────

  /** Rocks, debris, chunks and stalactites: gravity, geysers, slabs, the floor, and bodies. */
  private tickRocks(owner: Owner): void {
    const s = this.side(owner);
    const dt = this.dt;
    const now = this.now;
    const fr = this.frame();
    const keep: Rock[] = [];
    for (const k of s.rocks) {
      if (now < k.holdUntil) { keep.push(k); continue; }
      const prevY = k.y;
      const g = k.kind === 'lob' ? LOB_GRAV : GRAV;
      k.vy = Math.min(MAX_FALL * 1.2, k.vy + g * dt);
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      k.spin += (k.vx >= 0 ? 1 : -1) * dt * (k.kind === 'stal' ? 0 : 7);
      if (k.y < k.apexY) k.apexY = k.y;
      // Walls and ceiling.
      if (k.x < fr.left + k.r) { k.x = fr.left + k.r; k.vx = Math.abs(k.vx) * 0.5; }
      if (k.x > fr.right - k.r) { k.x = fr.right - k.r; k.vx = -Math.abs(k.vx) * 0.5; }
      if (k.y < fr.top + k.r && k.kind !== 'stal') { k.y = fr.top + k.r; k.vy = Math.abs(k.vy) * 0.3; }
      const tip = k.kind === 'stal' ? k.y + k.len : k.y + k.r;
      const prevTip = k.kind === 'stal' ? prevY + k.len : prevY + k.r;

      // Geysers: bounce once on the way in, ride the jet while inside.
      let bounced = false;
      for (const gy of this.allGeysers()) {
        const cap = this.geyserCap(gy);
        const inside = this.inGeyserX(gy, k.x, k.r) && tip > cap && k.y < gy.base;
        if (!inside) { k.geysers.delete(gy.id); continue; }
        if (!k.geysers.has(gy.id)) {
          k.geysers.add(gy.id);
          if (prevTip <= cap + 6 && k.vy > 0) {
            k.vy = -(k.vy * GEYSER_REST + GEYSER_KICK);
            k.vx += (k.x - gy.x) * 4;
            k.apexY = k.y;
            bounced = true;
            this.addFx(owner, 'splash', k.x, cap, 18, 360);
            this.sfx(owner, 'splash', k.x, 1.5, 0.25);
            continue;
          }
        }
        k.vy -= GEYSER_JET * Math.max(0, 1 - (gy.base - tip) / GEYSER_H) * dt;
      }

      // Bodies (only once it is coming down, for the debris knocked up by a slam).
      let gone = false;
      const armed = k.kind === 'lob' || k.kind === 'stal' || k.vy > 0;
      if (armed) {
        const fall = Math.max(0, tip - (k.kind === 'stal' ? fr.top + k.len : k.apexY + k.r));
        for (const t of this.targetsOf(owner)) {
          if (k.hit.has(t)) continue;
          const cy = k.kind === 'stal' ? k.y + k.len * 0.55 : k.y;
          const rr = k.kind === 'stal' ? STAL_R + k.len * 0.3 : k.r;
          if (Math.hypot(t.x - k.x, t.y - cy) > rr + this.bodyR(t)) continue;
          k.hit.add(t);
          this.hit(owner, t, this.rockDamage(owner, k, fall));
          this.sfx(owner, 'stone-slam', k.x, k.kind === 'stal' ? 0.9 : 1.4, 0.4);
          if (k.kind !== 'stal') { gone = true; break; }
        }
      }
      // Landing: on a slab's top, or the floor.
      if (!gone && !bounced && k.vy > 0) {
        for (const slab of this.allSlabs()) {
          if (slab.falling) continue;
          if (k.x < slab.x - k.r * 0.5 || k.x > slab.x + slab.w + k.r * 0.5) continue;
          if (prevTip <= slab.y + 3 && tip >= slab.y) {
            gone = true;
            // A stalactite or a heavy chunk cracks the slab it lands on.
            if (k.kind === 'stal' || k.kind === 'chunk') {
              slab.hp -= k.kind === 'stal' ? 30 : 15;
              slab.hurtAt = now;
              if (slab.hp <= 0) this.spendSlab(this.slabOwner(slab), slab);
            }
            k.y = slab.y - (k.kind === 'stal' ? k.len : k.r);
            break;
          }
        }
        if (!gone && tip >= fr.bottom) { gone = true; k.y = fr.bottom - (k.kind === 'stal' ? k.len : k.r); }
        if (gone && k.kind === 'lob' && k.skips < SKIP_BOUNCES && this.focus(owner, 'skipping')) {
          gone = false;
          k.skips++;
          k.vy = -Math.abs(k.vy) * SKIP_REST;
          k.apexY = k.y;
          this.addFx(owner, 'dust', k.x, k.y + k.r, 16, 300);
          this.sfx(owner, 'stone-slam', k.x, 1.5 + 0.2 * k.skips, 0.3);
        } else if (gone) {
          this.addFx(owner, 'shatter', k.x, k.kind === 'stal' ? k.y + k.len : k.y + k.r, k.kind === 'stal' ? 26 : k.r * 1.8, 460);
          if (k.kind !== 'debris') this.sfx(owner, 'crystal-shatter', k.x, k.kind === 'stal' ? 0.6 : 1.2, 0.3);
        }
      }
      if (gone) continue;
      if (now - k.born > 8000) continue;
      keep.push(k);
    }
    s.rocks = keep;
  }

  private rockDamage(owner: Owner, k: Rock, fall: number): number {
    switch (k.kind) {
      case 'lob':
        return (Math.min(LOB_MAX, LOB_DMG + fall * LOB_FALL_DMG) + SKIP_DMG * k.skips)
          * (this.focus(owner, 'landslide') ? LANDSLIDE_LOB_MULT : 1);
      case 'debris': return Math.min(22, 5 + fall * 0.035);
      case 'chunk': return Math.min(32, 10 + fall * 0.04);
      default: return Math.min(STAL_MAX, STAL_DMG + fall * STAL_FALL_DMG);
    }
  }

  /** Slabs: life, and (after the Catacombs) the fall — crushing whatever they come down on. */
  private tickSlabs(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    const dt = this.dt;
    const fr = this.frame();
    for (const slab of [...s.slabs]) {
      if (!slab.falling) {
        if (now - slab.born > this.slabLife(owner)) this.spendSlab(owner, slab);
        continue;
      }
      const fl = slab.falling;
      const prevBottom = slab.y + slab.h;
      fl.vy = Math.min(MAX_FALL, fl.vy + GRAV * dt);
      slab.y += fl.vy * dt;
      const bottom = slab.y + slab.h;
      const cx = slab.x + slab.w / 2;
      for (const gy of this.allGeysers()) {
        const cap = this.geyserCap(gy);
        const inside = gy.x > slab.x - GEYSER_W / 2 && gy.x < slab.x + slab.w + GEYSER_W / 2 && bottom > cap && slab.y < gy.base;
        if (!inside) { fl.geysers.delete(gy.id); continue; }
        if (!fl.geysers.has(gy.id)) {
          fl.geysers.add(gy.id);
          if (prevBottom <= cap + 6 && fl.vy > 0) {
            fl.vy = -(fl.vy * GEYSER_REST * 0.8 + GEYSER_KICK * 0.6);
            fl.apexY = slab.y;
            this.addFx(owner, 'splash', gy.x, cap, 34, 420);
            this.sfx(owner, 'splash', gy.x, 0.8, 0.4);
          }
        }
      }
      if (slab.y < fl.apexY) fl.apexY = slab.y;
      if (fl.vy > 0) {
        const dmg = Math.min(SLAB_FALL_DMG_MAX, SLAB_FALL_DMG + (slab.w * slab.h) / 1200);
        for (const t of this.targetsOf(owner)) {
          if (fl.hit.has(t)) continue;
          const tr = this.bodyR(t);
          if (t.x < slab.x - tr || t.x > slab.x + slab.w + tr || t.y < slab.y - tr || t.y > bottom + tr) continue;
          fl.hit.add(t);
          this.hit(owner, t, dmg);
          this.sfx(owner, 'stone-slam', t.x, 0.8, 0.5);
        }
      }
      if (bottom >= fr.bottom) {
        slab.y = fr.bottom - slab.h;
        this.addFx(owner, 'dust', cx, fr.bottom, slab.w * 0.7, 600);
        this.crumbleSlab(owner, slab);
      }
    }
  }

  private tickGeysers(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.geysers = s.geysers.filter((g) => now - g.born < GEYSER_MS);
    if (!this.simulates(owner)) return;
    for (const g of s.geysers) {
      if (now < g.tickAt) continue;
      g.tickAt = now + GEYSER_TICK_MS;
      const cap = this.geyserCap(g);
      for (const t of this.targetsOf(owner)) {
        if (!this.inGeyserX(g, t.x, this.bodyR(t) * 2)) continue;
        if (t.y < cap - this.bodyR(t) || t.y > g.base + 30) continue;
        this.hit(owner, t, GEYSER_TICK_DMG, { dot: true });
      }
    }
  }

  private tickCata(owner: Owner): void {
    const c = this.side(owner).cata;
    if (c && !c.erupted && this.now - c.start >= CATA_CHARGE_MS) this.eruptCata(owner);
  }

  /** Hostile shared-group shots are stopped by a slab, which takes their damage. */
  private tickShots(): void {
    const slabsP = this.sides.player.slabs;
    const slabsN = this.sides.npc.slabs;
    if (!slabsP.length && !slabsN.length) return;
    for (const go of this.api.projectiles.getChildren()) {
      const p = go as Projectile;
      if (!p.active || p.isHeal) continue;
      const shooter: Owner = p.isFromPlayer ? 'player' : 'npc';
      // Invasion: the npc slot is a co-op ally, and its shots are friendly.
      if (this.api.isInvasion && shooter === 'npc') continue;
      const slabs = shooter === 'player' ? slabsN : slabsP;
      const owner: Owner = shooter === 'player' ? 'npc' : 'player';
      const pr = Math.max(3, p.displayWidth * 0.35);
      for (const slab of slabs) {
        if (p.x < slab.x - pr || p.x > slab.x + slab.w + pr || p.y < slab.y - pr || p.y > slab.y + slab.h + pr) continue;
        slab.hp -= Math.max(1, p.damage);
        slab.hurtAt = this.now;
        this.addFx(owner, 'shatter', p.x, p.y, 10, 300);
        this.sfx(owner, 'stone-slam', p.x, 1.8, 0.25);
        p.setActive(false).setVisible(false);
        (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
        if (slab.hp <= 0) this.spendSlab(owner, slab);
        break;
      }
    }
  }

  private tickPushes(): void {
    const now = this.now;
    const b = this.api.bounds;
    for (let i = this.pushes.length - 1; i >= 0; i--) {
      const p = this.pushes[i];
      const k = Math.min(1, (now - p.born) / p.ms);
      const e = Phaser.Math.Easing.Quadratic.Out(k);
      const step = e - p.done;
      p.done = e;
      if (this.alive(p.f) && this.owns(p.f)) {
        const r = this.bodyR(p.f);
        p.f.setPosition(
          Phaser.Math.Clamp(p.f.x + p.dx * step, b.left + r, b.right - r),
          Phaser.Math.Clamp(p.f.y + p.dy * step, b.top + r, b.bottom - r),
        );
      }
      if (k >= 1) this.pushes.splice(i, 1);
    }
  }

  private tickEffects(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.fx = s.fx.filter((e) => now - e.born < e.ms);
    if (s.ghostStatue && now - s.ghostStatue > STATUE_MAX_MS) s.ghostStatue = 0;
    const m = s.mover;
    if (m.statue && now - m.statue.born > STATUE_MAX_MS) this.endStatue(owner);
  }

  /** The local bot's body: the AI's walk, turned into a side-on platformer's moves. */
  private tickNpcBody(): void {
    if (!this.hasGravity('npc')) return;
    const n = this.api.npc;
    const body = n.body as Phaser.Physics.Arcade.Body | null;
    if (!body) return;
    const m = this.sides.npc.mover;
    const speed = Math.max(60, n.speed * this.api.speedMultOf(n));
    const ai = { vx: body.velocity.x, vy: body.velocity.y };
    const fr = this.frame();
    const r = this.bodyR(n);
    const t = this.nearest('npc', n.x, n.y);
    const inp: MoveInput = { x: Phaser.Math.Clamp(ai.vx / speed, -1, 1), up: false, down: false, jump: false, jumpHeld: true, drop: false };
    const now = this.now;

    if (this.botPlan === 'ceiling' && !m.hanging) {
      // Up the nearest wall to hang for the Catacombs.
      const toL = n.x - fr.left;
      const toR = fr.right - n.x;
      inp.x = toL < toR ? -1 : 1;
      inp.up = true;
    } else if (m.hanging) {
      // Shuffle along the top over the target; let go when the plan says so.
      if (t) inp.x = Math.abs(t.x - n.x) > 30 ? Math.sign(t.x - n.x) : 0;
      if (this.botDrop || (now > this.botHangUntil && this.botPlan !== 'ceiling')) { inp.drop = true; this.botDrop = false; }
    } else if (t) {
      // The AI wants to go up the screen: jump (or climb, at a wall).
      const wantsUp = ai.vy < -40 || t.y < n.y - 90;
      if (wantsUp && m.grounded && now > this.botJumpAt) {
        inp.jump = true;
        this.botJumpAt = now + 700 + Math.random() * 500;
      }
      if (wantsUp && (n.x <= fr.left + r + 2 || n.x >= fr.right - r - 2)) {
        inp.up = true;
        inp.x = n.x <= fr.left + r + 2 ? -1 : 1;
      }
    }
    const wasHanging = m.hanging;
    const v = this.stepMover('npc', inp, speed);
    // Just grabbed the ceiling: stay a moment to lob from up there, then drop (for the statue).
    if (m.hanging && !wasHanging) this.botHangUntil = now + 1800;
    body.setVelocity(v.vx, v.vy);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (f) f.stoneIncomingMult = 1;
    }
    this.sides = { player: makeSide(), npc: makeSide() };
    this.pushes = [];
    this.t = 0;
    this.botPlan = 'none';
    this.botJumpAt = 0;
    this.botHangUntil = 0;
    this.botDrop = false;
    this.botSlab = null;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx, this.backGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.backGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.backGfx) this.backGfx = scene.add.graphics().setDepth(2.2);
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new StoneAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isStone('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isStone('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isStone('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isStone('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private busy(owner: Owner): boolean {
    const s = this.side(owner);
    return !!(s.slabs.length || s.rocks.length || s.geysers.length || s.cata || s.after.length || s.fx.length);
  }

  private idle(): boolean {
    if (this.isStone('player') || this.isStone('npc')) return false;
    if (this.pushes.length || this.playerAvatar || this.npcAvatar) return false;
    return !BOTH.some((o) => this.busy(o));
  }

  /** A side whose Stone is gone (dead, or swapped away) lets go of its statue and drag. */
  private dropSide(owner: Owner): void {
    const s = this.side(owner);
    this.endStatue(owner);
    s.drag = null;
    s.cata = null;
    s.mover.hanging = false;
    s.mover.lastY = null;
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    this.dt = Math.min(0.05, delta / 1000);
    this.t += this.dt;
    this.ensureLayers();
    this.ensureAvatars();

    for (const owner of BOTH) {
      if (!(this.isStone(owner) && this.alive(this.fighter(owner)))) this.dropSide(owner);
      this.tickCata(owner);
      this.tickAfter(owner);
      this.tickRocks(owner);
      this.tickSlabs(owner);
      this.tickGeysers(owner);
      this.tickEffects(owner);
    }
    this.tickNpcBody();
    this.tickShots();
    this.tickPushes();
    this.draw();
    this.updateAvatars(delta);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const bg = this.backGfx!;
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    for (const g of [bg, gg, ag]) g.clear();
    const now = this.now;
    const t = this.t;
    const fr = this.frame();
    if (!this.api.isInvasion) {
      const floorOwner: Owner = this.isStone('player') ? 'player' : 'npc';
      drawStoneFloor(bg, this.col(floorOwner), fr.left, fr.right, fr.bottom, this.api.bounds.bottom + 4);
    }

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);

      if (s.cata) {
        const k = Math.min(1, (now - s.cata.start) / CATA_CHARGE_MS);
        drawCatacombGlow(bg, col, fr.left, fr.right, fr.top, k, t);
        for (const sp of s.cata.spikes) drawStalactite(ag, col, sp.x, fr.top, sp.len * Math.min(1, k * 1.3), k, t, 0);
      }
      for (const g of s.geysers) {
        const age = now - g.born;
        drawGeyser(gg, col, g.x, g.base, this.geyserCap(g), GEYSER_W, t, g.seed, Math.min(1, (GEYSER_MS - age) / 400));
      }
      for (const slab of s.slabs) {
        const slide = this.focus(owner, 'landslide');
        const left = this.slabLife(owner) - (now - slab.born);
        const life = slide ? 1 : Math.min(1, left / 500);
        // Landslide: it shakes before it goes.
        const jx = slide && !slab.falling && left < LANDSLIDE_WARN_MS ? Math.sin(now * 0.09) * 2.5 : 0;
        const rise = Math.min(1, (now - slab.born) / 180);
        const hurt = Math.max(0, 1 - (now - slab.hurtAt) / 220);
        drawSlab(gg, col, slab.x + jx, slab.y, slab.w, slab.h, 1 - slab.hp / slab.maxHp, slab.seed, t, slab.falling ? 1 : life, rise, hurt);
      }
      if (s.drag && owner === 'player') {
        const p = this.api.pointer;
        drawDragPreview(ag, col, s.drag.x, s.drag.y, p.worldX, p.worldY, SLAB_MAX_W, SLAB_MAX_H, t);
      }
      for (const k of s.rocks) {
        if (k.kind === 'stal') {
          drawStalactite(ag, col, k.x, k.y, k.len, 1, t, now < k.holdUntil ? 0 : Math.min(1, k.vy / 900));
        } else {
          drawLobRock(ag, col, k.x, k.y, k.r, k.spin, k.seed, k.kind === 'lob' ? Math.min(1, Math.max(0, k.y - k.apexY) / 300) : 0);
        }
      }
      for (const e of s.fx) {
        const k = (now - e.born) / e.ms;
        if (e.kind === 'quake') drawQuake(gg, col, e.x, e.y, e.r, k, e.seed);
        else if (e.kind === 'splash') drawSplash(ag, col, e.x, e.y, e.r, k, e.seed);
        else if (e.kind === 'shatter') drawShatter(ag, col, e.x, e.y, e.r, k, e.seed);
        else if (e.kind === 'dust') drawDust(ag, col, e.x, e.y, e.r, k, e.seed);
        else drawSlab(gg, col, e.x - e.w / 2, e.y - e.h / 2 + k * 14, e.w, e.h, 1, e.seed, t, 1 - k, 1, 0, k);
      }

      // The statue, over the shaman's own rig.
      const f = this.fighter(owner);
      const statue = !!s.mover.statue || (s.ghostStatue > 0);
      if (statue && this.alive(f) && this.isStone(owner)) {
        const speed = s.mover.statue ? Math.max(0, s.mover.vy) : 600;
        drawStatue(ag, col, f.x, f.y, this.bodyR(f), Math.min(1, speed / 1100), t);
      }
      if (s.mover.hanging && this.alive(f)) drawCeilingCrumbs(ag, col, f.x, fr.top, t);
    }
  }

  private updateAvatars(delta: number): void {
    const top = this.frame().top;
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      const m = s.mover;
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(false);
      // A replica's hang is read off where it is.
      const hanging = m.hanging || (!this.simulates(owner) && f.y <= top + this.bodyR(f) + 3);
      if (s.cata) av.setHold('charge', ang);
      else if (hanging) av.setHold('reach', -Math.PI / 2);
      else if (m.climbing) av.setHold('reach', m.wallSide < 0 ? Math.PI : 0);
      else if (s.drag) av.setHold('draw', ang);
      else av.setHold(null, ang);
      if (av instanceof StoneAvatar) av.calling = !!s.cata;
      const statue = !!m.statue || s.ghostStatue > 0;
      av.update(delta, f.x, f.y, statue ? 0 : (f.forceInvisible ? 0 : f.alpha));
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  /** Stone Force: the player's body, side-on. */
  playerVelocity(speed: number): { vx: number; vy: number } | null {
    if (!this.hasGravity('player')) {
      this.sides.player.mover.lastY = null;
      return null;
    }
    const { aKey, dKey, wKey, sKey, spaceKey } = this.api;
    const m = this.sides.player.mover;
    const space = spaceKey.isDown;
    const sDown = sKey.isDown;
    let x = (dKey.isDown ? 1 : 0) - (aKey.isDown ? 1 : 0);
    if (this.api.player.invertedControlsUntil > this.now) x = -x;
    const inp: MoveInput = {
      x,
      up: wKey.isDown,
      down: sDown,
      jump: space && !m.spaceWas,
      jumpHeld: space,
      drop: (space && !m.spaceWas) || (sDown && !m.sWas),
    };
    m.spaceWas = space;
    m.sWas = sDown;
    return this.stepMover('player', inp, speed);
  }

  claimsSpace(): boolean { return this.hasGravity('player'); }

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isStone('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const s = this.sides.player;
    const m = s.mover;

    // E: the slab is dragged out while E is held, and raised when it comes up.
    if (s.drag) {
      if (!eKey.isDown || this.now - s.drag.born > DRAG_MAX_MS) {
        const d = s.drag;
        s.drag = null;
        this.raiseSlab('player', d.x, d.y, this.api.pointer.worldX, this.api.pointer.worldY);
      }
    } else if (just(eKey)) {
      p.castAbility(STONE_ID.form, ctx());
    }

    if (pointer.leftButtonDown() && !m.statue) p.castAbility(STONE_ID.lob, ctx());
    if (just(rKey) && !m.statue) p.castAbility(STONE_ID.statue, ctx());
    if (just(fKey)) p.castAbility(STONE_ID.rend, ctx());
    // The Catacombs need the ceiling (anywhere in an Invasion, where there is no climbing).
    if (just(qKey) && !s.cata && (m.hanging || this.api.isInvasion)) p.castAbility(STONE_ID.cata, ctx());
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === STONE_ID.cata && s.cata) return Math.max(0, 1 - (time - s.cata.start) / CATA_CHARGE_MS);
    return null;
  }

  /** Online pseudo-casts: anything `stn-`. Positions arrive in the sender's frame, mirrored in x. */
  replayNet(id: string): boolean {
    if (!id.startsWith('stn-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const s = this.sides.npc;
    switch (parts[0]) {
      case 'stn-pf': {
        // The opponent raised a slab (already mirrored: x is its left edge here).
        const w = n(3);
        const h = n(4);
        this.makeRoom('npc');
        const hp = Math.round(SLAB_HP + (w * h) / SLAB_HP_AREA);
        s.slabs.push({ id: ++this.seq, x: n(1), y: n(2), w, h, hp, maxHp: hp, born: this.now, seed: Math.random() * 10, hurtAt: 0, falling: null });
        this.addFx('npc', 'dust', n(1) + w / 2, n(2) + h, w * 0.6, 500);
        this.sfx('npc', 'stone-rise', n(1) + w / 2, 1.0, 0.5);
        break;
      }
      case 'stn-sl': {
        // Their statue hit something: the quake and the rocks it knocked up, drawn here.
        const x = n(1);
        const y = n(2);
        const p = n(3) / 100;
        const r = splashOf(this.fighter('npc'), STATUE_R + STATUE_R_PER * Math.min(p, 1.4));
        this.queueAfter('npc', x, y, r, 0);
        this.addFx('npc', 'quake', x, y, r, 700);
        this.addFx('npc', 'dust', x, y, r * 0.8, 650);
        this.sfx('npc', p > 0.8 ? 'explosion-large' : 'stone-slam', x, 0.8, 0.6);
        this.api.scene.cameras.main.shake(140 + 120 * Math.min(1, p), 0.004 + 0.006 * Math.min(1, p));
        for (let i = 0; i < 3 + Math.round(4 * Math.min(p, 1.2)); i++) {
          const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
          const sp = 380 + Math.random() * 300;
          s.rocks.push(this.makeRock('debris', x, y - 8, Math.cos(a) * sp, Math.sin(a) * sp, 6 + Math.random() * 3));
        }
        if (!n(4)) s.ghostStatue = 0;
        break;
      }
      case 'stn-q':
        this.startCata('npc', n(1), true);
        break;
      default:
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Height → Lob: rocks hit harder the further they fall — lob from above the target.
  //   Height → Statue: slam from straight above the target (off the ceiling is best).
  //   Earth-rend → Statue: a statue dropped onto its own geyser lands twice.
  //   Earth-rend → height: ride the geyser up toward the ceiling.
  //   Ceiling → Catacombs: climb to hang, then bring the roof down.
  //   Rock Formation → Catacombs: slabs above the target fall on them with the roof.
  //   Landslide focus: slabs go up over the target's head and come down on it by themselves.
  //   Rock Formation → shield: a slab between us soaks a shooter's fire.

  /** The launch point that lobs a rock onto `t` from the npc (high arc when we have height), or null. */
  npcLobAim(t: Fighter): Pt | null {
    const n = this.api.npc;
    const dx = t.x - n.x;
    const dy = -(t.y - n.y); // up is positive for the ballistic formula
    const v = LOB_SPEED;
    const g = LOB_GRAV;
    const disc = v ** 4 - g * (g * dx * dx + 2 * dy * v * v);
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const ax = Math.abs(dx) || 1;
    // The low arc is quicker; the high arc falls further. Take the high one when it stays in the room.
    const low = Math.atan2(v * v - root, g * ax);
    const high = Math.atan2(v * v + root, g * ax);
    const peak = (a: number): number => (v * Math.sin(a)) ** 2 / (2 * g);
    const room = n.y - this.frame().top - 20;
    const a = peak(high) < room && Math.abs(dx) > 80 ? high : low;
    const sx = Math.sign(dx) || 1;
    return { x: n.x + Math.cos(a) * 100 * sx, y: n.y - Math.sin(a) * 100 };
  }

  /** Dropping into a Statue now would land on the target (or its own geyser under them). */
  npcStatueWorth(t: Fighter): boolean {
    const n = this.api.npc;
    const m = this.sides.npc.mover;
    if (m.statue || m.grounded) return false;
    const below = t.y - n.y;
    if (below < 120) return false;
    const reach = STATUE_R + STATUE_R_PER * Math.min(1.4, below / STATUE_FALL_UNIT) * 0.6;
    if (Math.abs(t.x - n.x) < reach * 0.6) return true;
    // Its own geyser under us, with the target near the cap or the base: a double impact.
    return this.sides.npc.geysers.some((g) => this.inGeyserX(g, n.x, this.bodyR(n))
      && Math.abs(t.x - g.x) < reach);
  }

  /** The Catacombs are worth it: we hang from the ceiling. */
  npcCataReady(): boolean {
    return this.sides.npc.mover.hanging && !this.sides.npc.cata;
  }

  /** A slab to raise: above the target when the roof is about to come down, else a shield between us. */
  npcSlabPlan(t: Fighter, ultSoon: boolean): { x: number; y: number; w: number; h: number } | null {
    const n = this.api.npc;
    // Landslide: a slab over their head is a slow bomb.
    if (this.focus('npc', 'landslide') && t.y > this.frame().top + 200) return { x: t.x - 110, y: t.y - 190, w: 220, h: 60 };
    if (this.sides.npc.slabs.length >= this.slabMax('npc')) return null;
    if (ultSoon) return { x: t.x - 70, y: Math.max(this.frame().top + 70, t.y - 190), w: 140, h: 30 };
    const d = Math.hypot(t.x - n.x, t.y - n.y);
    if (d < 220) return null;
    const a = Math.atan2(t.y - n.y, t.x - n.x);
    const cx = n.x + Math.cos(a) * 70;
    const cy = n.y + Math.sin(a) * 70;
    return { x: cx - 16, y: cy - 55, w: 32, h: 110 };
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const n = b.self;
    const s = this.sides.npc;
    const m = s.mover;
    const ultReady = n.getCooldownRatio(STONE_ID.cata) >= 1;

    // Head for the ceiling when the roof is ready to fall.
    this.botPlan = ultReady && !m.hanging && !this.api.isInvasion ? 'ceiling' : 'none';

    if (!b.skipSpecials) {
      if (this.npcCataReady() && ultReady) {
        // Slabs over the target first, then the roof.
        const plan = this.npcSlabPlan(t, true);
        if (plan && s.slabs.length < 2) { this.botSlab = plan; const c = cast(STONE_ID.form, plan.x, plan.y); if (c) return c; this.botSlab = null; }
        const c = cast(STONE_ID.cata);
        if (c) { this.botHangUntil = this.now + CATA_CHARGE_MS + 600; return c; }
      }
      if (this.npcStatueWorth(t)) {
        if (m.hanging) { this.botDrop = true; return null; }
        const c = cast(STONE_ID.statue);
        if (c) return c;
      }
      // Ride a geyser up toward the ceiling, or erupt one under a target standing by us.
      if (m.grounded && (this.botPlan === 'ceiling' || (Math.abs(t.x - n.x) < 50 && Math.abs(t.y - n.y) < 160))) {
        const c = cast(STONE_ID.rend);
        if (c) return c;
      }
      const plan = this.npcSlabPlan(t, false);
      if (plan && (b.dist > 260 || this.focus('npc', 'landslide'))) { this.botSlab = plan; const c = cast(STONE_ID.form, plan.x, plan.y); if (c) return c; this.botSlab = null; }
    }
    const aim = this.npcLobAim(t);
    if (aim && b.dist < 620) return cast(STONE_ID.lob, aim.x, aim.y);
    if (b.dist > 400) b.moveToward(t.x, t.y, 300);
    return null;
  }

  /** The shaman's palette, for anyone who wants the rune purple. */
  static readonly CURSE_COLOR = STONE.purple;
}
