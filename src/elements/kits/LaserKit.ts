import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { Projectile } from '../../combat/Projectile';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  BeamSeg, LaserAvatar, LaserColorFn,
  drawAimLine, drawBeam, drawEmitterShot, drawLaserField, drawMark, drawPhoton, drawRailgun, drawSplicerBeam,
  drawTripwire,
} from './LaserVisuals';
import { chord, corners, entry, touches, type FieldKind, type FieldShape, type Pt } from './LaserShapes';
import {
  RECT_NODES, drawCone, drawFieldParts, drawHexField, drawLaserTrap, drawLock, drawMissile, drawMissileBurst, drawPhased,
  drawPhaseField, drawPulser, drawRectField, drawTrapSnap,
} from './LaserUpgradeVisuals';

const BOTH: Owner[] = ['player', 'npc'];
const LASER_PHASE_COLOR = 0x9fe8ff;

export const LASER_ELEMENT_ID = 'laser';
export const LASER_ID = {
  refraction: 'laser-refraction',
  field: 'laser-field',
  tripwire: 'laser-tripwire',
  photon: 'laser-photon',
  splice: 'laser-splice',
};

// ── Reflection scaling (shared by every laser) ────────────────────────────────
/** Damage multiplier by reflections so far (walls, bounces inside a laser field and a tripwire crossing), capped at 4. */
const REFL_MULT = [1, 1.6, 2.3, 3.1, 4.0];
/** No beam is longer than this, however it bounces. */
const BEAM_MAX_LEN = 2600;
const MUZZLE = 18;

// ── Refraction (Click) ────────────────────────────────────────────────────────
const CLICK_DMG = 8;
const CLICK_WALLS = 3;
const CLICK_PAD = 5;
const CLICK_FX_MS = 320;

// ── Laser Field (E) ───────────────────────────────────────────────────────────
const FIELD_R = 85;
const FIELD_MS = 6000;
/** One field per caster: a new one replaces the old. */
const FIELD_MAX = 1;
const FIELD_TICK_MS = 500;
/** Per tick to each foe inside — a slight burn, not the point of the field. */
const FIELD_DMG = 2;
/** A laser that enters a field bounces round inside it this many times before it leaves. */
const FIELD_BOUNCES = 5;
/** A foe crossed several times in one field takes the strongest pass whole and this share of each other one. */
const FIELD_REPEAT_MULT = 0.25;
/** A shot that crosses a field is chopped into this many pieces, the damage shared between them. */
const CHOP_PIECES = 6;
/** Total spread of the chopped pieces' fan, radians. */
const CHOP_FAN = 1.2;

// ── Tripwire (R) ──────────────────────────────────────────────────────────────
const TRIP_MS = 8000;
const TRIP_DMG = 6;
/** One body is tripped at most this often. */
const TRIP_REARM_MS = 1000;
const MARK_MS = 4000;
/** A marked body takes this much more from a reflected laser. */
const MARK_MULT = 1.25;

// ── Photon Step (F) ───────────────────────────────────────────────────────────
const PHOTON_DIST = 460;
const PHOTON_FX_MS = 380;

// ── Molecular Splicer (Q) ─────────────────────────────────────────────────────
const SPLICER_MS = 6000;
/** How fast the beam sweeps round, radians a second (about 43°/s). */
const SPLICER_TURN = 0.75;
const SPLICER_TICK_MS = 125;
/** Per tick to each body on the beam, × the reflection multiplier. */
const SPLICER_DMG = 5;
const SPLICER_PAD = 16;
/** Right-click can reverse the sweep at most this often. */
const SPLICER_SWAP_MS = 400;
/** The railgun's muzzle sits this far out from the body along the beam. */
const RAIL_LEN = 78;
/** The gun rides on the shoulder, this far above the middle of the body. */
const RAIL_LIFT = 27;

// ── Upgrades ──────────────────────────────────────────────────────────────────
/** Click+ (Pulsers): this many on the walls at once, each moving on when its time is up. */
const PULSERS = 4;
const PULSER_MS = 7000;
const PULSER_R = 24;
/** Damage per pulser a laser has bounced off, and how much wider it gets each side. At most two count. */
const PULSE_MULT = 0.25;
const PULSE_PAD = 7;
const PULSE_MAX = 2;

/** E+ (Disassembly): the parts' flight, and the rectangle they build. */
const FLIGHT_MS = 900;
const PART_R = 13;
const RECT_LEN = 300;
const RECT_WID = 96;
/** Gap between the caster and its near end, so a laser is fired into it and not from inside it. */
const RECT_GAP = 36;
/** The rectangle lasts what the circle had left, and at least this. */
const RECT_MIN_MS = 3500;

/** R+ (Hex Trap). */
const TRAP_R = 140;
const TRAP_MS = 9000;
const TRAP_ARM_MS = 300;
const HEX_MS = 3000;
const HEX_R = 46;
/** A laser bounces fewer times in the small hexagon than in a field. */
const HEX_BOUNCES = 3;
const SNAP_FX_MS = 260;

/** F+ (Phase Field). */
const PHASE_R = 130;
const PHASE_MS = 5000;
const PHASE_SPEED = 1.35;
/** Share of the hits that pass straight through somebody phased. */
const PHASE_CHANCE = 0.4;

/** Q+ (Target Lock): the cone round the beam, and the missiles it guides. */
const CONE_HALF = 0.32;
const CONE_LEN = 640;
const LOCK_MS = 500;
const MISSILE_EVERY_MS = 420;
const MISSILE_DMG = 5;
const MISSILE_SPEED = 460;
const MISSILE_MS = 2500;
/** A hit drags its target at the beam this fast, for this long. */
const PULL_SPEED = 230;
const PULL_MS = 320;
const BURST_FX_MS = 300;

// Focuses
/** Trickshot: more walls, and one more reflection that counts. */
const TRICK_WALLS = 5;
const TRICK_MAX_LEN = 4200;
const TRICK_MULT = [0.5, ...REFL_MULT.slice(1), 5.0];
/** Lattice: a second field, and both of them burn. */
const LATTICE_FIELDS = 2;
const LATTICE_FIELD_DMG = 4;
const LATTICE_WALLS = 2;
/** Dragnet: the wire creeps after whoever is nearest, this many px a second. */
const DRAGNET_CRAWL = 70;
/** ...and the big trap creeps too. */
const DRAGNET_TRAP_CRAWL = 45;
const DRAGNET_MARK_MULT = 1.6;
const DRAGNET_FIELD_MS = 3500;
const DRAGNET_CLICK_DMG = 6;

type LaserKind = 'click' | 'splicer';

interface Field extends FieldShape {
  /** `r`: with the owner's splash radius on it, fixed when it is placed. */
  owner: Owner; born: number; until: number; seed: number; flashAt: number; tickAt: number;
  /** A hexagon: the body it is shut round. */
  on: Fighter | null;
}

/** R+: waiting for somebody to walk in. */
interface Trap { owner: Owner; x: number; y: number; r: number; rot: number; born: number; until: number }

/** E+: a field in pieces, on its way to being a rectangle. */
interface Flight { born: number; lands: number; to: Field; parts: { from: Pt; to: Pt; bow: number }[]; hitAt: number }

/** Click+: `wall` 0 left, 1 right, 2 top, 3 bottom; `u` 0…1 along it (so it stays put if the walls move). */
interface Pulser { wall: number; u: number; born: number; until: number; flashAt: number }

interface Missile { x: number; y: number; ang: number; target: Fighter; born: number; until: number; trail: Pt[] }

interface Tripwire {
  ax: number; ay: number; bx: number; by: number;
  /** Where the emitter shot left from, for the flight streak. */
  fromX: number; fromY: number;
  born: number; until: number;
  rearm: Map<Fighter, number>;
  flashAt: number;
}

/** `repeat`: one of the weaker passes through a foe inside a field (see FIELD_REPEAT_MULT). */
interface Hit { f: Fighter; refl: number; x: number; y: number; repeat?: boolean; power?: number }

interface Trace { segs: BeamSeg[]; hits: Hit[]; fields: Field[]; throughTrip: boolean; pulsers: Pulser[]; chained: boolean }

interface Beam { segs: BeamSeg[]; born: number }
interface Blink { pts: { x: number; y: number }[]; born: number; seed: number }

interface Side {
  beams: Beam[];
  blinks: Blink[];
  trip: Tripwire | null;
  /** Molecular Splicer: the beam is up until this time (0 = off). */
  splicerUntil: number;
  splicerBorn: number;
  splicerAng: number;
  /** +1 clockwise (screen), -1 counter-clockwise. */
  splicerDir: number;
  splicerTickAt: number;
  splicerSwapAt: number;
  /** This frame's beam path, for drawing. */
  splicerSegs: BeamSeg[];
  pulsers: (Pulser | null)[];
  flight: Flight | null;
  /** Q+: how long each body has been in the cone, and when it may next be sent a missile. */
  locks: Map<Fighter, { heat: number; nextAt: number }>;
  missiles: Missile[];
  /** Bodies a missile is dragging at the beam. */
  pulls: { f: Fighter; until: number }[];
  bursts: { x: number; y: number; born: number; seed: number }[];
  snaps: { trap: Trap; f: Fighter; x: number; y: number; r: number; born: number }[];
  /** A hit just passed through (F+), for the flicker. */
  slipAt: number;
  /** Online: the path the other machine says its last laser took (it hit flying parts). */
  toldPath: { segs: BeamSeg[]; at: number } | null;
}

const makeSide = (): Side => ({
  beams: [], blinks: [], trip: null,
  splicerUntil: 0, splicerBorn: 0, splicerAng: 0, splicerDir: 1, splicerTickAt: 0, splicerSwapAt: 0, splicerSegs: [],
  pulsers: [], flight: null, locks: new Map(), missiles: [], pulls: [], bursts: [], snaps: [], slipAt: -1e9, toldPath: null,
});

/**
 * Laser — a high-skill sniper. See `src/elements/laser.ts` for the keys.
 *
 * - **Reflection** (passive) — every laser hits harder for each reflection before it reaches a body:
 *   ×1 / 1.6 / 2.3 / 3.1 / 4.0. A wall bounce, a bounce inside a laser field and a pass through the
 *   owner's tripwire each count. Every laser pierces, and hits a foe again each time a bounce (wall or field rim)
 *   brings it back across them. It can hit its own caster, once, after it has reflected.
 * - **Refraction** — a hitscan laser, up to 3 wall bounces, with an aiming line for the owner.
 * - **Laser Field** — a circle of lasers at the cursor. Foes inside take a slight burn; any shot that
 *   crosses it is chopped into 6 pieces sharing its damage; a laser that enters it bounces round
 *   inside 5 times before it leaves, hitting a foe in there on every pass (the strongest
 *   in full, the others for a quarter). Any Laser user's beams use every field.
 * - **Tripwire** — an emitter shot to the wall along the aim; a beam straight across to the opposite
 *   wall hurts and marks enemies who cross it (+25% from reflected lasers for 4s).
 * - **Photon Step** — a 460px blink toward the cursor that bounces off walls (twice at most).
 * - **Molecular Splicer** — a railgun on the back fires a giant beam for 6s that sweeps slowly round
 *   the arena, shredding what it crosses (damage ticks). Right-click reverses the sweep. The caster
 *   keeps moving and casting. The beam stops at the wall but fields and the tripwire still work on it.
 *
 * Upgrades:
 * - **Pulsers** (Click+) — four pulsing circles on the walls, moving every 7s. A laser that bounces off
 *   one is wider and 25% stronger, twice at most.
 * - **Disassembly** (E+) — E again takes the field apart; its nine parts fly over and build a long
 *   rectangle in front of the caster (`Flight`). A laser that hits a part in the air bounces off every
 *   one, then goes straight at the nearest enemy (`trace`'s chain).
 * - **Hex Trap** (R+) — a tripwire that runs through the caster's own field turns the field into a big
 *   trap; whoever touches it is hurt, marked and shut in a hexagon field that moves with them.
 * - **Phase Field** (F+) — a Photon Step that meets the caster's own field stops in it and turns it into
 *   a bigger phase field: +35% speed, 40% of hits pass through (`Fighter.laserPhase`), own lasers miss.
 * - **Target Lock** (Q+) — a cone round the Splicer's beam; half a second inside it and guided missiles
 *   follow, each dragging its target toward the beam.
 *
 * Online the casts replay on both machines (the geometry is deterministic); only the owner's sim
 * deals damage. `lzr-mk:ms` tells the victim's machine to draw its mark; `lzr-sw:ang:dir` syncs a
 * Splicer reversal; `lzr-pu` places a pulser, `lzr-rf` a rebuilt field, `lzr-bm` the path of a chained
 * laser, `lzr-hx` a sprung trap, `lzr-ms` a missile. Each player sees the arena flipped, so every x and
 * angle is mirrored on arrival. Invasion: `api.enemies`.
 */
export class LaserKit implements KitModule {
  readonly id = LASER_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: LaserColorFn;
  private readonly ncol: LaserColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private fields: Field[] = [];
  private traps: Trap[] = [];
  private coneGfx: Phaser.GameObjects.Graphics | null = null;
  /** Shots already chopped (or born of a chop): never chopped again. */
  private chopped = new WeakSet<Projectile>();
  private railGfx: Phaser.GameObjects.Graphics | null = null;
  private prevRight = false;
  /** Marks: body → (who marked it, until). */
  private marks: { f: Fighter; by: Owner; until: number }[] = [];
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
  private col(owner: Owner): LaserColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private focus(owner: Owner, name: 'trickshot' | 'lattice' | 'dragnet'): boolean { return this.api.hasFocus(owner, `laser-${name}`); }
  private clickWalls(owner: Owner): number {
    return this.focus(owner, 'trickshot') ? TRICK_WALLS : this.focus(owner, 'lattice') ? LATTICE_WALLS : CLICK_WALLS;
  }

  private up(owner: Owner, slot: 'click' | 'e' | 'r' | 'f' | 'q'): boolean { return this.api.hasUpgrade(owner, slot); }

  /** Their half of an online duel: this machine sees it left to right. */
  private mirrored(owner: Owner): boolean { return owner === 'npc' && this.api.isOnline && !this.api.isInvasion; }

  /** A field `owner` placed that can still be made into something else. */
  private ownFields(owner: Owner): Field[] {
    return this.fields.filter((fd) => fd.owner === owner && (fd.kind === 'circle' || fd.kind === 'rect') && this.now < fd.until);
  }

  private makeField(owner: Owner, kind: FieldKind, x: number, y: number, r: number, ms: number): Field {
    const now = this.now;
    return { owner, kind, x, y, r, ang: 0, len: 0, wid: 0, born: now, until: now + ms, seed: Math.random() * 10, flashAt: now, tickAt: now + FIELD_TICK_MS, on: null };
  }

  /** Whether `owner` is standing in a phase field of their own (F+). */
  phased(owner: Owner): boolean {
    const f = this.fighter(owner);
    return this.alive(f) && this.fields.some((fd) => fd.kind === 'phase' && fd.owner === owner && this.now < fd.until && touches(fd, f.x, f.y));
  }

  private pulserAt(p: Pulser): Pt & { nx: number; ny: number } {
    const b = this.api.bounds;
    if (p.wall < 2) return { x: p.wall ? b.right : b.left, y: b.top + b.height * p.u, nx: p.wall ? -1 : 1, ny: 0 };
    return { x: b.left + b.width * p.u, y: p.wall === 3 ? b.bottom : b.top, nx: 0, ny: p.wall === 3 ? -1 : 1 };
  }

  /** Where the parts in the air are now: out sideways, then in to their corner. */
  private partsNow(fl: Flight): Pt[] {
    const k = Phaser.Math.Clamp((this.now - fl.born) / (fl.lands - fl.born), 0, 1);
    const e = k * k * (3 - 2 * k);
    return fl.parts.map((p) => {
      const dx = p.to.x - p.from.x, dy = p.to.y - p.from.y, l = Math.hypot(dx, dy) || 1, w = Math.sin(k * Math.PI) * p.bow;
      return { x: p.from.x + dx * e - dy / l * w, y: p.from.y + dy * e + dx / l * w };
    });
  }

  private isLaser(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === LASER_ELEMENT_ID : this.api.npcElementId === LASER_ELEMENT_ID;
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

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof LaserAvatar) av.flare = 1;
  }

  private isMarked(f: Fighter, by: Owner): boolean {
    return this.marks.some((m) => m.f === f && m.by === by && this.now < m.until);
  }

  private mark(by: Owner, f: Fighter): void {
    this.marks = this.marks.filter((m) => !(m.f === f && m.by === by));
    this.marks.push({ f, by, until: this.now + MARK_MS });
    if (f === this.api.npc) this.relay(by, `lzr-mk:${MARK_MS}`);
  }

  // ── Geometry ───────────────────────────────────────────────────────────────

  /** Distance along (dx, dy) from (x, y) to the arena edge, and which axis it meets. */
  private toWall(x: number, y: number, dx: number, dy: number, inset = 0): { t: number; axis: 'x' | 'y' } {
    const b = this.api.bounds;
    const tx = dx > 1e-9 ? (b.right - inset - x) / dx : dx < -1e-9 ? (b.left + inset - x) / dx : Infinity;
    const ty = dy > 1e-9 ? (b.bottom - inset - y) / dy : dy < -1e-9 ? (b.top + inset - y) / dy : Infinity;
    return tx <= ty ? { t: Math.max(0, tx), axis: 'x' } : { t: Math.max(0, ty), axis: 'y' };
  }

  /** Where segment p→p+d·len crosses segment a→b, as a distance along d, or null. */
  private crossAt(x: number, y: number, dx: number, dy: number, len: number, ax: number, ay: number, bx: number, by: number): number | null {
    const ex = bx - ax;
    const ey = by - ay;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) return null;
    const t = ((ax - x) * ey - (ay - y) * ex) / den;
    const u = ((ax - x) * dy - (ay - y) * dx) / den;
    if (t < 0.5 || t > len || u < 0 || u > 1) return null;
    return t;
  }

  /**
   * Walk a laser from (ox, oy) along `ang`: wall bounces, bounces inside a laser field and a pass
   * through the owner's tripwire each add a reflection. A laser that enters a field bounces round
   * inside it `FIELD_BOUNCES` times, then leaves along its last chord. A foe is hit once between
   * bounces, so again on every leg that crosses them; the caster is hit once a laser at most (in a
   * field, at the highest reflection count it reached). Returns the segments and, in path
   * order, every hit it would land with the reflections it had when it got there. Side-effect
   * free — the aiming line, the bot and the casts all use it.
   */
  trace(owner: Owner, ox: number, oy: number, ang: number, kind: LaserKind): Trace {
    const caster = this.fighter(owner);
    const maxWalls = kind === 'splicer' ? 0 : this.clickWalls(owner);
    const basePad = kind === 'splicer' ? SPLICER_PAD : CLICK_PAD;
    let power = 0;
    const phased = this.phased(owner);
    const side = this.side(owner);
    const bits = side.flight ? this.partsNow(side.flight) : [];
    const pulsers = this.up(owner, 'click') ? side.pulsers.filter((p): p is Pulser => !!p && this.now < p.until) : [];
    const pulsed: Pulser[] = [];
    let chained = false;
    const bodies = this.targetsOf(owner);
    // Phased, your own lasers go through you.
    if (phased) { if (bodies.includes(caster)) bodies.splice(bodies.indexOf(caster), 1); } else if (this.alive(caster) && !bodies.includes(caster)) bodies.push(caster);
    const trip = this.side(owner).trip;
    const segs: BeamSeg[] = [];
    const hits: Hit[] = [];
    const usedFields: Field[] = [];
    const trapped: Field[] = [];
    /** Bodies hit since the last bounce. */
    const hitSet = new Set<Fighter>();
    /** The laser turned: foes can be hit again, the caster cannot. */
    const bounced = (): void => {
      const self = hitSet.has(caster);
      hitSet.clear();
      if (self) hitSet.add(caster);
    };
    let tripUsed = !trip;
    let through = false;
    let x = ox;
    let y = oy;
    let dx = Math.cos(ang);
    let dy = Math.sin(ang);
    let refl = 0;
    let walls = 0;
    let budget = this.focus(owner, 'trickshot') ? TRICK_MAX_LEN : BEAM_MAX_LEN;
    const live = this.fields.filter((fd) => this.now < fd.until);
    // A field the laser starts inside never traps it.
    for (const fd of live) if (touches(fd, ox, oy)) usedFields.push(fd);

    /** Bodies crossed along x,y → +d·len not hit since the last bounce, as distances along it. */
    const crossed = (len: number): { t: number; f: Fighter }[] => {
      const out: { t: number; f: Fighter }[] = [];
      for (const f of bodies) {
        if (hitSet.has(f)) continue;
        const fx = f.x - x;
        const fy = f.y - y;
        const proj = fx * dx + fy * dy;
        if (proj < 0 || proj > len) continue;
        if (Math.abs(fx * dy - fy * dx) > this.bodyR(f) + basePad + power * PULSE_PAD) continue;
        out.push({ t: proj, f });
      }
      return out;
    };

    for (let guard = 0; guard < 16 && budget > 0; guard++) {
      const wall = this.toWall(x, y, dx, dy);
      let field: Field | null = null;
      let tField = Infinity;
      for (const fd of live) {
        if (usedFields.includes(fd)) continue;
        const tt = entry(fd, x, y, dx, dy);
        if (tt !== null && tt < tField) { tField = tt; field = fd; }
      }
      // The nearest part in the air on this line.
      let part = -1;
      let tPart = Infinity;
      if (!chained) {
        bits.forEach((b, i) => {
          const proj = (b.x - x) * dx + (b.y - y) * dy;
          if (proj > 0.5 && proj < tPart && Math.abs((b.x - x) * dy - (b.y - y) * dx) <= PART_R + basePad) { tPart = proj; part = i; }
        });
      }
      const tEnd = Math.min(wall.t, tField, tPart, budget);
      const startRefl = refl;

      // Events along this segment, in order.
      const evs: { t: number; f: Fighter | null }[] = crossed(tEnd);
      if (!tripUsed && trip) {
        const tc = this.crossAt(x, y, dx, dy, tEnd, trip.ax, trip.ay, trip.bx, trip.by);
        if (tc !== null) evs.push({ t: tc, f: null });
      }
      evs.sort((a, b) => a.t - b.t);
      for (const e of evs) {
        if (!e.f) { tripUsed = true; through = true; refl++; continue; }
        // A laser only turns on its caster once it has reflected.
        if (e.f === caster && refl === 0) continue;
        hitSet.add(e.f);
        hits.push({ f: e.f, refl, power, x: x + dx * e.t, y: y + dy * e.t });
      }

      segs.push({ x0: x, y0: y, x1: x + dx * tEnd, y1: y + dy * tEnd, refl: startRefl, power });
      const spent = budget <= tEnd;
      budget -= tEnd;
      x += dx * tEnd;
      y += dy * tEnd;
      if (spent) break;

      if (part >= 0 && tPart <= Math.min(wall.t, tField)) {
        // Off every part in turn, nearest next, then straight at the enemy nearest the last one.
        chained = true;
        const firstLeg = hits.length;
        const left = bits.slice();
        let at = left.splice(part, 1)[0];
        const leg = (to: Pt, through: boolean): void => {
          const len = Math.hypot(to.x - x, to.y - y) || 1;
          dx = (to.x - x) / len;
          dy = (to.y - y) / len;
          const L = through ? this.toWall(x, y, dx, dy).t : len;
          refl++;
          hitSet.clear();
          for (const c of crossed(L)) if (c.f !== caster) hits.push({ f: c.f, refl, power, x: x + dx * c.t, y: y + dy * c.t });
          segs.push({ x0: x, y0: y, x1: x + dx * L, y1: y + dy * L, refl, power });
          x += dx * L;
          y += dy * L;
        };
        segs[segs.length - 1].x1 = x = at.x;
        segs[segs.length - 1].y1 = y = at.y;
        while (left.length) {
          let n = 0;
          left.forEach((b, i) => { if (Math.hypot(b.x - at.x, b.y - at.y) < Math.hypot(left[n].x - at.x, left[n].y - at.y)) n = i; });
          at = left.splice(n, 1)[0];
          leg(at, false);
        }
        const foe = bodies.filter((f) => f !== caster).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
        leg(foe ?? { x: x + dx, y: y + dy }, true);
        this.markRepeats(hits, firstLeg);
        break;
      }
      if (field && tField <= wall.t) {
        // Trapped: chord after chord round the inside of the circle, a reflection at each bounce.
        usedFields.push(field);
        trapped.push(field);
        let selfHit: Hit | null = null;
        const firstInside = hits.length;
        const inX = dx;
        const inY = dy;
        const polygon = field.kind === 'rect' || field.kind === 'hex';
        let bounces = field.kind === 'hex' ? HEX_BOUNCES : FIELD_BOUNCES;
        const most = bounces + (field.kind === 'hex' ? 1 : 4);
        for (let k = 0; k <= bounces && budget > 0; k++) {
          const c0 = chord(field, x, y, dx, dy);
          const len = Math.min(budget, c0.len);
          for (const c of crossed(len)) {
            const hit: Hit = { f: c.f, refl, power, x: x + dx * c.t, y: y + dy * c.t };
            if (c.f === caster) {
              if (refl > 0) selfHit = hit;
              continue;
            }
            hitSet.add(c.f);
            hits.push(hit);
          }
          segs.push({ x0: x, y0: y, x1: x + dx * len, y1: y + dy * len, refl, power });
          budget -= len;
          x += dx * len;
          y += dy * len;
          // Straight sides would send a shot right back at whoever fired it: it keeps bouncing until it faces away.
          if (k === bounces && polygon && bounces < most && dx * inX + dy * inY < -0.7) bounces++;
          if (k === bounces) break;
          const dn = dx * c0.nx + dy * c0.ny;
          dx -= 2 * dn * c0.nx;
          dy -= 2 * dn * c0.ny;
          refl++;
          bounced();
        }
        this.markRepeats(hits, firstInside);
        if (selfHit) { hitSet.add(caster); hits.push(selfHit); }
        continue;
      }
      if (walls >= maxWalls) break;
      walls++;
      refl++;
      bounced();
      if (wall.axis === 'x') dx = -dx; else dy = -dy;
      for (const p of pulsers) {
        if (pulsed.includes(p)) continue;
        const at = this.pulserAt(p);
        if (Math.hypot(at.x - x, at.y - y) > PULSER_R + CLICK_PAD) continue;
        pulsed.push(p);
        power = Math.min(PULSE_MAX, power + 1);
      }
    }
    return { segs, hits, fields: trapped, throughTrip: through, pulsers: pulsed, chained };
  }

  /** Reflections only climb, so a foe's last pass is the strongest: the ones before it, back to `from`, are repeats. */
  private markRepeats(hits: Hit[], from: number): void {
    const full = new Set<Fighter>();
    for (let i = hits.length - 1; i >= from; i--) {
      if (full.has(hits[i].f)) hits[i].repeat = true;
      else full.add(hits[i].f);
    }
  }

  /** What a hit does: the base times the reflection multiplier (and the mark). */
  private hitDamage(owner: Owner, kind: LaserKind, h: Hit): number {
    const base = kind === 'splicer' ? SPLICER_DMG : this.focus(owner, 'dragnet') ? DRAGNET_CLICK_DMG : CLICK_DMG;
    const table = kind === 'click' && this.focus(owner, 'trickshot') ? TRICK_MULT : REFL_MULT;
    let d = base * table[Math.min(table.length - 1, h.refl)];
    if (h.refl > 0 && h.f !== this.fighter(owner) && this.isMarked(h.f, owner)) d *= this.focus(owner, 'dragnet') ? DRAGNET_MARK_MULT : MARK_MULT;
    if (h.repeat) d *= FIELD_REPEAT_MULT;
    d *= 1 + PULSE_MULT * (h.power ?? 0);
    return Math.round(d);
  }

  private muzzle(owner: Owner, ang: number): { x: number; y: number } {
    const f = this.fighter(owner);
    return { x: f.x + Math.cos(ang) * MUZZLE, y: f.y + Math.sin(ang) * MUZZLE };
  }

  /** Where the Splicer's beam starts for hitting things: at the shoulder, so nobody can stand inside the barrel. */
  private railBreech(owner: Owner, ang: number): Pt {
    const f = this.fighter(owner);
    return { x: f.x + Math.cos(ang) * MUZZLE, y: f.y - RAIL_LIFT + Math.sin(ang) * MUZZLE };
  }

  /** Light up what a traced laser touched, and on the owner's sim deal every hit. */
  private land(owner: Owner, kind: LaserKind, tr: Trace, loud: boolean): void {
    for (const fd of tr.fields) fd.flashAt = this.now;
    const trip = this.side(owner).trip;
    if (trip && tr.throughTrip) trip.flashAt = this.now;
    for (const p of tr.pulsers) p.flashAt = this.now;
    const fl = this.side(owner).flight;
    if (fl && tr.chained) {
      if (loud || this.now - fl.hitAt > 200) this.sfx(owner, 'crystal-chime', fl.to.x, 1.5, 0.5);
      fl.hitAt = this.now;
    }
    if (!this.simulates(owner)) return;
    const caster = this.fighter(owner);
    for (const h of tr.hits) {
      const dmg = this.hitDamage(owner, kind, h);
      if (dmg <= 0 || !this.alive(h.f)) continue;
      if (h.f === caster) {
        h.f.takeDamage(dmg, { selfInflicted: true });
      } else {
        h.f.takeDamage(dmg, { source: caster, sourceX: h.x, sourceY: h.y });
      }
      if (loud) this.sfx(owner, 'hit-heavy', h.f.x, 1.3 - Math.min(4, h.refl) * 0.08, 0.3 + Math.min(4, h.refl) * 0.07);
    }
  }

  /** Fire a Refraction for real: draw it, and on the owner's sim deal every hit. */
  private fire(owner: Owner, ang: number): void {
    const m = this.muzzle(owner, ang);
    const tr = this.trace(owner, m.x, m.y, ang, 'click');
    const s = this.side(owner);
    if (this.mirrored(owner) && s.toldPath && this.now - s.toldPath.at < 400) { tr.segs = s.toldPath.segs; s.toldPath = null; }
    s.beams.push({ segs: tr.segs, born: this.now });
    // The parts are never in quite the same place on two machines: say where it really went.
    if (tr.chained) this.relay(owner, `lzr-bm:${[tr.segs[0].x0, tr.segs[0].y0, ...tr.segs.flatMap((q) => [q.x1, q.y1])].map(Math.round).join(',')}`);
    if (tr.pulsers.length) this.sfx(owner, 'crystal-chime', this.pulserAt(tr.pulsers[0]).x, 0.9 + tr.pulsers.length * 0.25, 0.45);
    this.land(owner, 'click', tr, true);
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: the reflecting hitscan laser. */
  doRefraction(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.fire(owner, ang);
    this.avatar(owner)?.play('punch', ang);
    this.flare(owner);
    this.sfx(owner, 'beam-fire', f.x, 1.6, 0.45);
    this.sfx(owner, 'air-snipe', f.x, 1.3, 0.3);
  }

  /** E: a circle of lasers at the cursor (inside the arena). */
  doField(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const b = this.api.bounds;
    const x = Phaser.Math.Clamp(tx, b.left + FIELD_R * 0.5, b.right - FIELD_R * 0.5);
    const y = Phaser.Math.Clamp(ty, b.top + FIELD_R * 0.5, b.bottom - FIELD_R * 0.5);
    const mine = this.ownFields(owner);
    if (mine.length >= (this.focus(owner, 'lattice') ? LATTICE_FIELDS : FIELD_MAX)) this.fields.splice(this.fields.indexOf(mine[0]), 1);
    this.fields.push(this.makeField(owner, 'circle', x, y, splashOf(f, FIELD_R), this.focus(owner, 'dragnet') ? DRAGNET_FIELD_MS : FIELD_MS));
    this.avatar(owner)?.play('punch', Math.atan2(y - f.y, x - f.x));
    this.flare(owner);
    this.sfx(owner, 'beam-charge', x, 1.5, 0.45);
    this.sfx(owner, 'zap', x, 0.9, 0.35);
  }

  /** E again (E+): the round field nearest the aim comes apart and flies over. Returns whether there was one. */
  reformField(owner: Owner, tx: number, ty: number): boolean {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.up(owner, 'e') || s.flight || !this.alive(f)) return false;
    const fd = this.ownFields(owner).filter((q) => q.kind === 'circle').sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty))[0];
    if (!fd) return false;
    const b = this.api.bounds;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const scale = fd.r / FIELD_R;
    const wid = RECT_WID * scale;
    const len = Phaser.Math.Clamp(this.toWall(f.x, f.y, ca, sa).t - RECT_GAP, 150, RECT_LEN * scale);
    // Kept wholly inside the walls.
    const hx = Math.min(b.width / 2, (Math.abs(ca) * len + Math.abs(sa) * wid) / 2);
    const hy = Math.min(b.height / 2, (Math.abs(sa) * len + Math.abs(ca) * wid) / 2);
    const x = Phaser.Math.Clamp(f.x + ca * (RECT_GAP + len / 2), b.left + hx, b.right - hx);
    const y = Phaser.Math.Clamp(f.y + sa * (RECT_GAP + len / 2), b.top + hy, b.bottom - hy);
    this.startFlight(owner, fd, x, y, ang, len, wid);
    this.relay(owner, `lzr-rf:${[fd.x, fd.y, x, y].map(Math.round).join(':')}:${ang.toFixed(3)}:${Math.round(len)}:${Math.round(wid)}`);
    this.avatar(owner)?.play('punch', ang);
    this.flare(owner);
    return true;
  }

  private startFlight(owner: Owner, fd: Field, x: number, y: number, ang: number, len: number, wid: number): void {
    const now = this.now;
    this.fields = this.fields.filter((q) => q !== fd);
    const to = this.makeField(owner, 'rect', x, y, wid * 0.7, 0);
    Object.assign(to, { ang, len, wid, born: now + FLIGHT_MS, until: Math.max(fd.until, now + FLIGHT_MS + RECT_MIN_MS), tickAt: now + FLIGHT_MS + FIELD_TICK_MS });
    const c = corners(to);
    const spin = this.t * 0.6 + fd.seed;
    const parts = RECT_NODES.map(([i, u], n) => {
      const a = c[i], b = c[(i + 1) % 4], q = spin + n / RECT_NODES.length * Math.PI * 2;
      return { from: { x: fd.x + Math.cos(q) * fd.r, y: fd.y + Math.sin(q) * fd.r }, to: { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }, bow: (n % 2 ? 1 : -1) * (22 + n * 5) };
    });
    this.side(owner).flight = { born: now, lands: now + FLIGHT_MS, to, parts, hitAt: -1e9 };
    this.sfx(owner, 'gear-turn', fd.x, 1.8, 0.5);
    this.sfx(owner, 'whoosh', fd.x, 1.4, 0.45);
  }

  private tickFlight(owner: Owner): void {
    const s = this.side(owner);
    const fl = s.flight;
    if (!fl || this.now < fl.lands) return;
    s.flight = null;
    fl.to.flashAt = this.now;
    this.fields.push(fl.to);
    this.sfx(owner, 'beam-charge', fl.to.x, 1.8, 0.4);
  }

  /** Click+: keep four pulsers on the walls. Only the owner's sim picks where. */
  private tickPulsers(owner: Owner): void {
    const s = this.side(owner);
    if (!this.isLaser(owner) || !this.up(owner, 'click')) { s.pulsers = []; return; }
    if (!this.simulates(owner)) return;
    const now = this.now;
    const b = this.api.bounds;
    for (let i = 0; i < PULSERS; i++) {
      const old = s.pulsers[i];
      if (old && now < old.until) continue;
      let best: Pulser | null = null;
      let room = -1;
      // Of a few random spots, the one with the most room round it.
      for (let n = 0; n < 5; n++) {
        const wall = Math.random() < b.height / (b.width + b.height) ? Phaser.Math.Between(0, 1) : Phaser.Math.Between(2, 3);
        // The health bar hangs over the middle of the top wall.
        const u = wall === 2 ? 0.5 + (Math.random() < 0.5 ? -1 : 1) * Phaser.Math.FloatBetween(0.32, 0.43) : Phaser.Math.FloatBetween(0.1, 0.9);
        const p: Pulser = { wall, u, born: now, until: now + PULSER_MS * (old ? 1 : 0.55 + i * 0.15), flashAt: -1e9 };
        const at = this.pulserAt(p);
        let near = 1e4;
        s.pulsers.forEach((q, j) => { if (q && j !== i) { const o = this.pulserAt(q); near = Math.min(near, Math.hypot(o.x - at.x, o.y - at.y)); } });
        if (near > room) { room = near; best = p; }
      }
      s.pulsers[i] = best;
      if (best) this.relay(owner, `lzr-pu:${i}:${best.wall}:${best.u.toFixed(3)}:${Math.round(best.until - now)}`);
    }
  }

  /** E's burn and chop, every frame. */
  private tickFields(): void {
    const now = this.now;
    for (const fd of this.fields) {
      if (now >= fd.tickAt && this.simulates(fd.owner)) {
        fd.tickAt = now + FIELD_TICK_MS;
        const caster = this.fighter(fd.owner);
        for (const f of this.targetsOf(fd.owner)) {
          if (!touches(fd, f.x, f.y, this.bodyR(f) * 0.5)) continue;
          f.takeDamage(this.focus(fd.owner, 'lattice') ? LATTICE_FIELD_DMG : FIELD_DMG, { source: caster, sourceX: fd.x, sourceY: fd.y, dot: true });
        }
      }
    }
    const group = this.api.projectiles;
    if (!group || !this.fields.length) return;
    for (const obj of group.getChildren().slice()) {
      if (!(obj instanceof Projectile) || !obj.active || this.chopped.has(obj)) continue;
      const fd = this.fields.find((q) => touches(q, obj.x, obj.y));
      if (fd) this.chop(obj, fd);
    }
  }

  /** Cut a shot into `CHOP_PIECES` that share its damage, fanned round its heading. */
  private chop(p: Projectile, fd: Field): void {
    this.chopped.add(p);
    const body = p.body as Phaser.Physics.Arcade.Body | null;
    const vx = body?.velocity.x ?? 0;
    const vy = body?.velocity.y ?? 0;
    const speed = Math.hypot(vx, vy);
    if (speed < 1) return;
    const base = Math.atan2(vy, vx);
    const dmg = Math.max(1, Math.round(p.damage / CHOP_PIECES));
    const { scene, projectiles } = this.api;
    for (let i = 0; i < CHOP_PIECES; i++) {
      const a = base + (i / (CHOP_PIECES - 1) - 0.5) * CHOP_FAN;
      const piece = new Projectile(scene, p.x, p.y, p.texture.key, dmg, p.isFromPlayer);
      piece.isPowered = p.isPowered;
      piece.perkBoost = p.perkBoost;
      piece.isHeal = p.isHeal;
      piece.portalUsed = p.portalUsed;
      piece.ruinRusted = p.ruinRusted;
      piece.hitOverride = p.hitOverride;
      piece.setScale(p.scaleX * 0.6, p.scaleY * 0.6);
      piece.setTint(p.tintTopLeft);
      piece.setRotation(a);
      this.chopped.add(piece);
      // The group's create-callback replaces the body on add: velocity only after.
      projectiles.add(piece);
      piece.launch(Math.cos(a) * speed, Math.sin(a) * speed);
    }
    p.destroy();
    fd.flashAt = this.now;
    this.sfx(fd.owner, 'zap', fd.x, 1.8, 0.3);
  }

  /** R: an emitter onto the wall along the aim, and a beam straight across from it. */
  doTripwire(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const b = this.api.bounds;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const w = this.toWall(f.x, f.y, dx, dy);
    const hx = f.x + dx * w.t;
    const hy = f.y + dy * w.t;
    const across = w.axis === 'x'
      ? { ax: hx, ay: hy, bx: hx > (b.left + b.right) / 2 ? b.left : b.right, by: hy }
      : { ax: hx, ay: hy, bx: hx, by: hy > (b.top + b.bottom) / 2 ? b.top : b.bottom };
    const into = this.up(owner, 'r') ? this.fieldOnWire(owner, f, { x: hx, y: hy }, across) : null;
    if (into) {
      this.layTrap(owner, into);
      this.avatar(owner)?.play('punch', ang);
      this.flare(owner);
      return;
    }
    this.side(owner).trip = {
      ...across, fromX: f.x, fromY: f.y, born: this.now, until: this.now + TRIP_MS, rearm: new Map(), flashAt: this.now,
    };
    this.avatar(owner)?.play('punch', ang);
    this.flare(owner);
    this.sfx(owner, 'trap-set', f.x, 1.4, 0.5);
    this.sfx(owner, 'digital-beep', f.x, 1.2, 0.3);
  }

  /** R+: the first of the caster's own fields that the emitter flies into, or that the wire would run through. */
  private fieldOnWire(owner: Owner, from: Pt, hit: Pt, w: { ax: number; ay: number; bx: number; by: number }): Field | null {
    const on = (a: Pt, b: Pt): Field | null => {
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      let best: Field | null = null;
      let bt = len;
      for (const fd of this.ownFields(owner)) {
        const t = entry(fd, a.x, a.y, (b.x - a.x) / len, (b.y - a.y) / len);
        if (t !== null && t < bt) { bt = t; best = fd; }
      }
      return best;
    };
    return on(from, hit) ?? on({ x: w.ax, y: w.ay }, { x: w.bx, y: w.by });
  }

  private layTrap(owner: Owner, fd: Field): void {
    const now = this.now;
    this.fields = this.fields.filter((q) => q !== fd);
    this.traps = this.traps.filter((q) => q.owner !== owner);
    this.traps.push({ owner, x: fd.x, y: fd.y, r: splashOf(this.fighter(owner), TRAP_R), rot: 0, born: now, until: now + TRAP_MS });
    this.sfx(owner, 'trap-set', fd.x, 0.8, 0.6);
    this.sfx(owner, 'beam-charge', fd.x, 1.1, 0.4);
  }

  private trapShape(tr: Trap): FieldShape { return { kind: 'hex', x: tr.x, y: tr.y, r: tr.r, ang: tr.rot, len: 0, wid: 0 }; }

  /** Everybody touching an armed trap sets it off, and each gets a hexagon of their own. */
  private tickTraps(dt: number): void {
    for (const tr of this.traps.slice()) {
      const foes = this.targetsOf(tr.owner);
      if (this.focus(tr.owner, 'dragnet') && foes.length) {
        const f = foes.reduce((a, b) => (Math.hypot(a.x - tr.x, a.y - tr.y) < Math.hypot(b.x - tr.x, b.y - tr.y) ? a : b));
        const d = Math.hypot(f.x - tr.x, f.y - tr.y);
        if (d > 1) { const step = Math.min(d, DRAGNET_TRAP_CRAWL * dt); tr.x += (f.x - tr.x) / d * step; tr.y += (f.y - tr.y) / d * step; }
      }
      if (!this.simulates(tr.owner) || this.now < tr.born + TRAP_ARM_MS) continue;
      const shape = this.trapShape(tr);
      const caught = foes.filter((f) => touches(shape, f.x, f.y, this.bodyR(f) * 0.4));
      if (!caught.length) continue;
      this.traps = this.traps.filter((q) => q !== tr);
      for (const f of caught) {
        this.shutHex(tr.owner, f, tr);
        f.takeDamage(TRIP_DMG, { source: this.fighter(tr.owner), sourceX: tr.x, sourceY: tr.y });
        this.mark(tr.owner, f);
      }
      if (caught.includes(this.api.npc)) this.relay(tr.owner, `lzr-hx:${Math.round(tr.x)}:${Math.round(tr.y)}`);
    }
  }

  private shutHex(owner: Owner, f: Fighter, tr: Trap): void {
    const r = Math.max(HEX_R, this.bodyR(f) + 24);
    this.fields = this.fields.filter((fd) => !(fd.on === f && fd.owner === owner));
    const hex = this.makeField(owner, 'hex', f.x, f.y, r, HEX_MS);
    hex.on = f;
    this.fields.push(hex);
    this.side(owner).snaps.push({ trap: tr, f, x: f.x, y: f.y, r, born: this.now });
    this.sfx(owner, 'trap-snap', f.x, 1.2, 0.65);
    this.sfx(owner, 'zap', f.x, 1.2, 0.4);
  }

  /** The blink path from (x, y) along `ang`: `dist` long, bouncing off walls. */
  private photonPath(x: number, y: number, ang: number, dist: number, inset: number): { x: number; y: number }[] {
    const pts = [{ x, y }];
    let dx = Math.cos(ang);
    let dy = Math.sin(ang);
    let left = dist;
    for (let i = 0; i < 3 && left > 0; i++) {
      const w = this.toWall(x, y, dx, dy, inset);
      const step = Math.min(left, w.t);
      x += dx * step;
      y += dy * step;
      left -= step;
      pts.push({ x, y });
      if (w.axis === 'x') dx = -dx; else dy = -dy;
    }
    return pts;
  }

  /** F+: the caster's own field a blink path meets first, and the path cut short in the middle of it. */
  private blinkInto(owner: Owner, pts: Pt[]): { fd: Field; pts: Pt[] } | null {
    const own = this.ownFields(owner).filter((fd) => !touches(fd, pts[0].x, pts[0].y));
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 1) continue;
      const dx = (b.x - a.x) / len, dy = (b.y - a.y) / len;
      let best: Field | null = null;
      let bt = len;
      for (const fd of own) { const t = entry(fd, a.x, a.y, dx, dy); if (t !== null && t < bt) { bt = t; best = fd; } }
      if (!best) continue;
      const mid = Phaser.Math.Clamp((best.x - a.x) * dx + (best.y - a.y) * dy, bt, len);
      return { fd: best, pts: [...pts.slice(0, i + 1), { x: a.x + dx * mid, y: a.y + dy * mid }] };
    }
    return null;
  }

  /** F: a blink of light toward the cursor, bouncing off walls. */
  doPhoton(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    let pts = this.photonPath(f.x, f.y, ang, PHOTON_DIST, this.bodyR(f) + 2);
    const into = this.up(owner, 'f') ? this.blinkInto(owner, pts) : null;
    if (into) {
      pts = into.pts;
      const at = pts[pts.length - 1];
      this.fields = this.fields.filter((q) => (q !== into.fd) && !(q.kind === 'phase' && q.owner === owner));
      this.fields.push(this.makeField(owner, 'phase', at.x, at.y, splashOf(f, PHASE_R), PHASE_MS));
      this.sfx(owner, 'space-slash', at.x, 1.5, 0.4);
    }
    this.side(owner).blinks.push({ pts, born: this.now, seed: Math.random() * 10 });
    this.sfx(owner, 'blink', f.x, 1.3, 0.55);
    this.flare(owner);
    if (!this.simulates(owner)) return;
    const end = pts[pts.length - 1];
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.reset(end.x, end.y); else f.setPosition(end.x, end.y);
  }

  /** Whether `owner`'s Molecular Splicer beam is up. */
  splicing(owner: Owner): boolean { return this.side(owner).splicerUntil > this.now; }

  /** Q: the railgun comes up on the back and the beam starts its sweep from the aim. */
  doSplice(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const now = this.now;
    s.splicerAng = Math.atan2(ty - f.y, tx - f.x);
    s.splicerDir = this.mirrored(owner) ? -1 : 1;
    s.locks.clear();
    s.splicerBorn = now;
    s.splicerUntil = now + SPLICER_MS;
    s.splicerTickAt = now;
    s.splicerSwapAt = 0;
    this.flare(owner);
    this.sfx(owner, 'beam-charge', f.x, 0.7, 0.7);
    this.sfx(owner, 'beam-fire', f.x, 0.6, 0.9);
    this.api.scene.cameras.main.shake(200, 0.005);
  }

  /** Right-click: reverse the sweep. Returns whether it turned. */
  swapSplicer(owner: Owner): boolean {
    const s = this.side(owner);
    if (!this.splicing(owner) || this.now < s.splicerSwapAt) return false;
    s.splicerDir = -s.splicerDir;
    s.splicerSwapAt = this.now + SPLICER_SWAP_MS;
    this.sfx(owner, 'gear-turn', this.fighter(owner).x, 1.6, 0.4);
    this.relay(owner, `lzr-sw:${s.splicerAng.toFixed(3)}:${s.splicerDir}`);
    return true;
  }

  /** The Splicer, every frame: turn, trace, and shred on the tick. */
  private tickSplicer(owner: Owner, dt: number): void {
    const s = this.side(owner);
    s.splicerSegs = [];
    if (s.splicerUntil <= 0) return;
    const f = this.fighter(owner);
    if (!this.splicing(owner) || !this.isLaser(owner) || !this.alive(f)) { s.splicerUntil = 0; return; }
    s.splicerAng = Phaser.Math.Angle.Wrap(s.splicerAng + s.splicerDir * SPLICER_TURN * dt);
    if (this.up(owner, 'q')) this.tickLocks(owner, dt);
    const m = this.railBreech(owner, s.splicerAng);
    const tr = this.trace(owner, m.x, m.y, s.splicerAng, 'splicer');
    s.splicerSegs = tr.segs;
    if (this.now < s.splicerTickAt) return;
    s.splicerTickAt = this.now + SPLICER_TICK_MS;
    this.land(owner, 'splicer', tr, false);
    if (tr.hits.length) this.sfx(owner, 'zap', tr.hits[0].f.x, 0.7 + Math.random() * 0.2, 0.25);
  }

  /** Q+: bodies in the cone heat up; a locked one is sent missiles until it has cooled again. */
  private tickLocks(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const now = this.now;
    const y0 = f.y - RAIL_LIFT;
    const foes = this.targetsOf(owner);
    for (const k of [...s.locks.keys()]) if (!foes.includes(k)) s.locks.delete(k);
    for (const e of foes) {
      const d = Math.hypot(e.x - f.x, e.y - y0);
      const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - y0, e.x - f.x) - s.splicerAng));
      // A body counts by its edge, not its middle.
      const inside = d < CONE_LEN && off < CONE_HALF + Math.atan2(this.bodyR(e) * 0.7, Math.max(20, d));
      const lock = s.locks.get(e) ?? { heat: 0, nextAt: 0 };
      const was = lock.heat;
      lock.heat = Phaser.Math.Clamp(lock.heat + (inside ? 1 : -1) * dt * 1000, 0, LOCK_MS * 1.6);
      if (lock.heat <= 0) { s.locks.delete(e); continue; }
      s.locks.set(e, lock);
      if (lock.heat < LOCK_MS) continue;
      if (was < LOCK_MS) this.sfx(owner, 'status-mark', e.x, 1.6, 0.5);
      if (now < lock.nextAt || !this.simulates(owner)) continue;
      lock.nextAt = now + MISSILE_EVERY_MS;
      this.launchMissile(owner, e);
      if (e === this.api.npc) this.relay(owner, 'lzr-ms');
    }
  }

  private launchMissile(owner: Owner, target: Fighter): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    // Up and out of the power cell, alternately left and right.
    const ang = s.splicerAng + Math.PI + (s.missiles.length % 2 ? 1 : -1) * 1.1;
    const x = f.x - Math.cos(s.splicerAng) * 28;
    const y = f.y - RAIL_LIFT - Math.sin(s.splicerAng) * 28;
    s.missiles.push({ x, y, ang, target, born: this.now, until: this.now + MISSILE_MS, trail: [{ x, y }] });
    this.sfx(owner, 'whoosh', x, 1.7, 0.35);
  }

  private tickMissiles(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const now = this.now;
    s.missiles = s.missiles.filter((m) => {
      if (now >= m.until || !this.alive(m.target)) { s.bursts.push({ x: m.x, y: m.y, born: now, seed: m.born }); return false; }
      const age = (now - m.born) / 1000;
      const want = Math.atan2(m.target.y - m.y, m.target.x - m.x);
      m.ang = Phaser.Math.Angle.RotateTo(m.ang, want, (3 + age * 16) * dt);
      const sp = MISSILE_SPEED * Math.min(1, 0.45 + age * 1.4) * dt;
      m.x += Math.cos(m.ang) * sp;
      m.y += Math.sin(m.ang) * sp;
      m.trail.push({ x: m.x, y: m.y });
      if (m.trail.length > 14) m.trail.shift();
      if (Math.hypot(m.target.x - m.x, m.target.y - m.y) > this.bodyR(m.target) + 8) return true;
      s.bursts.push({ x: m.x, y: m.y, born: now, seed: m.born });
      this.sfx(owner, 'explosion-small', m.x, 1.5, 0.4);
      s.pulls = s.pulls.filter((p) => p.f !== m.target);
      s.pulls.push({ f: m.target, until: now + PULL_MS });
      if (this.simulates(owner)) m.target.takeDamage(MISSILE_DMG, { source: this.fighter(owner), sourceX: m.x, sourceY: m.y });
      return false;
    });
    // Dragged at the nearest point of the beam. Online, each body is moved by its own machine.
    s.pulls = s.pulls.filter((p) => now < p.until && this.alive(p.f));
    const beam = s.splicerSegs[0];
    if (!beam || !this.splicing(owner)) return;
    const ex = beam.x1 - beam.x0;
    const ey = beam.y1 - beam.y0;
    const l2 = ex * ex + ey * ey || 1;
    const b = this.api.bounds;
    for (const { f } of s.pulls) {
      if (f.netGhost) continue;
      const u = Phaser.Math.Clamp(((f.x - beam.x0) * ex + (f.y - beam.y0) * ey) / l2, 0, 1);
      const dx = beam.x0 + ex * u - f.x;
      const dy = beam.y0 + ey * u - f.y;
      const d = Math.hypot(dx, dy);
      if (d < 4) continue;
      const step = Math.min(d, PULL_SPEED * dt);
      const r = this.bodyR(f);
      f.setPosition(Phaser.Math.Clamp(f.x + dx / d * step, b.left + r, b.right - r), Phaser.Math.Clamp(f.y + dy / d * step, b.top + r, b.bottom - r));
    }
  }

  /** F+: whoever stands in their own phase field lets some hits through. Only on the machine that owns the body. */
  private tickPhase(owner: Owner): void {
    const f = this.fighter(owner);
    if (!f) return;
    const on = this.simulates(owner) && this.isLaser(owner) && this.phased(owner);
    f.laserPhase = on ? this.phaseRoll[owner] : null;
    if (owner !== 'player') return;
    const fd = on ? this.fields.find((q) => q.kind === 'phase' && q.owner === 'player') : null;
    if (!!fd !== this.phaseShown) this.phaseShown = !!fd;
    else if (!fd) return;
    this.api.setStatusIndicator('laser-phase', fd ? {
      name: 'Phase Field', emoji: '🌀', color: LASER_PHASE_COLOR, until: fd.until,
      description: '35% faster, 40% of hits pass through you, and your own lasers cannot hit you.',
    } : null);
  }

  private phaseShown = false;
  private readonly phaseRoll: Record<Owner, () => boolean> = { player: () => this.rollPhase('player'), npc: () => this.rollPhase('npc') };
  private rollPhase(owner: Owner): boolean {
    if (Math.random() >= PHASE_CHANCE) return false;
    this.side(owner).slipAt = this.now;
    this.sfx(owner, 'blink', this.fighter(owner).x, 1.8, 0.3);
    return true;
  }

  getPlayerSpeedMult(): number { return this.phased('player') ? PHASE_SPEED : 1; }
  getNpcSpeedMult(): number { return this.phased('npc') ? PHASE_SPEED : 1; }

  /** Code's Force Quit: a Splicer beam still sweeping is shut off. */
  cancelCharges(f: Fighter): string[] {
    const owner: Owner | null = f === this.api.player ? 'player' : f === this.api.npc ? 'npc' : null;
    if (!owner || !this.splicing(owner)) return [];
    this.side(owner).splicerUntil = 0;
    return ['Molecular Splicer'];
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    this.sides = { player: makeSide(), npc: makeSide() };
    this.fields = [];
    this.traps = [];
    for (const o of BOTH) { const f = this.fighter(o); if (f) f.laserPhase = null; }
    this.phaseShown = false;
    this.chopped = new WeakSet();
    this.marks = [];
    this.t = 0;
    this.prevRight = false;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.coneGfx, this.groundGfx, this.railGfx, this.airGfx, this.hudGfx]) g?.destroy();
    this.coneGfx = this.groundGfx = this.railGfx = this.airGfx = this.hudGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.coneGfx) this.coneGfx = scene.add.graphics().setDepth(3.2);
    // Over the whole rig and the beam: under them, the body and the beam's glow hid it completely.
    if (!this.railGfx) this.railGfx = scene.add.graphics().setDepth(8.2);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(9.5);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new LaserAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isLaser('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isLaser('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isLaser('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isLaser('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isLaser('player') || this.isLaser('npc')) return false;
    if (this.fields.length || this.traps.length || this.marks.length || this.playerAvatar || this.npcAvatar) return false;
    return !BOTH.some((o) => {
      const s = this.side(o);
      return s.beams.length || s.blinks.length || s.trip || s.splicerUntil || s.flight || s.missiles.length || s.bursts.length || s.snaps.length;
    });
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) { this.destroyLayers(); for (const o of BOTH) this.tickPhase(o); }
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    const now = this.now;
    this.ensureLayers();
    this.ensureAvatars();
    this.fields = this.fields.filter((fd) => now < fd.until && (!fd.on || this.alive(fd.on)));
    // A hexagon goes where its body goes.
    for (const fd of this.fields) if (fd.on) { fd.x = fd.on.x; fd.y = fd.on.y; }
    this.traps = this.traps.filter((q) => now < q.until);
    for (const owner of BOTH) {
      const s = this.side(owner);
      this.tickPulsers(owner);
      this.tickFlight(owner);
      this.tickSplicer(owner, dt);
      this.tickMissiles(owner, dt);
      this.tickPhase(owner);
      s.bursts = s.bursts.filter((b) => now - b.born < BURST_FX_MS);
      s.snaps = s.snaps.filter((b) => now - b.born < SNAP_FX_MS);
      s.beams = s.beams.filter((b) => now - b.born < CLICK_FX_MS);
      s.blinks = s.blinks.filter((b) => now - b.born < PHOTON_FX_MS);
      if (s.trip && now >= s.trip.until) s.trip = null;
      this.tickTrip(owner, dt);
    }
    this.tickTraps(dt);
    this.tickFields();
    this.marks = this.marks.filter((m) => now < m.until && this.alive(m.f));
    this.draw();
    this.updateAvatars(delta);
  }

  /** Dragnet: both ends slide along their walls toward the nearest enemy. */
  private crawl(owner: Owner, tr: Tripwire, dt: number): void {
    const flat = tr.ay === tr.by;
    let gap = Infinity;
    for (const f of this.targetsOf(owner)) {
      const d = flat ? f.y - tr.ay : f.x - tr.ax;
      if (Math.abs(d) < Math.abs(gap)) gap = d;
    }
    if (!Number.isFinite(gap)) return;
    const step = Phaser.Math.Clamp(gap, -DRAGNET_CRAWL * dt, DRAGNET_CRAWL * dt);
    if (flat) { tr.ay += step; tr.by += step; } else { tr.ax += step; tr.bx += step; }
  }

  /** Bodies on the tripwire beam are hurt and marked (once a second each). */
  private tickTrip(owner: Owner, dt: number): void {
    const tr = this.side(owner).trip;
    if (!tr) return;
    if (this.focus(owner, 'dragnet')) this.crawl(owner, tr, dt);
    if (!this.simulates(owner)) return;
    const now = this.now;
    const ex = tr.bx - tr.ax;
    const ey = tr.by - tr.ay;
    const len2 = ex * ex + ey * ey || 1;
    for (const f of this.targetsOf(owner)) {
      const u = Phaser.Math.Clamp(((f.x - tr.ax) * ex + (f.y - tr.ay) * ey) / len2, 0, 1);
      const d = Math.hypot(f.x - (tr.ax + ex * u), f.y - (tr.ay + ey * u));
      if (d > this.bodyR(f)) continue;
      if (now < (tr.rearm.get(f) ?? 0)) continue;
      tr.rearm.set(f, now + TRIP_REARM_MS);
      tr.flashAt = now;
      f.takeDamage(TRIP_DMG, { source: this.fighter(owner), sourceX: f.x, sourceY: f.y });
      this.mark(owner, f);
      this.sfx(owner, 'status-mark', f.x, 1.2, 0.45);
      this.sfx(owner, 'zap', f.x, 1.6, 0.3);
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const rg = this.railGfx!;
    const ag = this.airGfx!;
    const hg = this.hudGfx!;
    const cg = this.coneGfx!;
    cg.clear();
    gg.clear();
    rg.clear();
    ag.clear();
    hg.clear();
    const now = this.now;
    const t = this.t;

    for (const fd of this.fields) {
      const fade = Math.min(1, (fd.until - now) / 400, (now - fd.born) / 180);
      const flash = Math.max(0, 1 - (now - fd.flashAt) / 280);
      const col = this.col(fd.owner);
      if (fd.kind === 'rect') drawRectField(gg, col, fd, t, fd.seed, fade, flash);
      else if (fd.kind === 'phase') drawPhaseField(gg, col, fd.x, fd.y, fd.r, t, fd.seed, fade, flash);
      // The trap closing on them is still being drawn: the hexagon takes over when it lands.
      else if (fd.kind === 'hex') drawHexField(ag, col, fd, t, fd.seed, now - fd.born < SNAP_FX_MS ? 0 : Math.min(1, (fd.until - now) / 300), flash);
      else drawLaserField(gg, col, fd.x, fd.y, fd.r, t, fd.seed, fade, flash);
    }
    for (const tr of this.traps) {
      drawLaserTrap(gg, this.col(tr.owner), tr.x, tr.y, tr.r, tr.rot, t, Math.min(1, (now - tr.born) / TRAP_ARM_MS), Math.min(1, (tr.until - now) / 400));
    }

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      if (s.trip) {
        const tr = s.trip;
        const fly = Math.min(1, (now - tr.born) / 90);
        if (fly < 1) {
          drawEmitterShot(ag, col, tr.fromX, tr.fromY, tr.ax, tr.ay, fly);
        } else {
          const fade = Math.min(1, (tr.until - now) / 400);
          const flash = Math.max(0, 1 - (now - tr.flashAt) / 250);
          drawTripwire(gg, col, tr.ax, tr.ay, tr.bx, tr.by, t, fade, flash);
        }
      }
      for (const p of s.pulsers) {
        if (!p || now >= p.until) continue;
        const at = this.pulserAt(p);
        drawPulser(ag, col, at.x, at.y, at.nx, at.ny, PULSER_R, t, p.u * 9, Math.min(1, (now - p.born) / 300, (p.until - now) / 400), Math.max(0, 1 - (now - p.flashAt) / 350));
      }
      if (s.flight) {
        drawFieldParts(ag, col, this.partsNow(s.flight), Math.min(1, (now - s.flight.born) / FLIGHT_MS), t, Math.max(0, 1 - (now - s.flight.hitAt) / 250), s.flight.to);
      }
      for (const q of s.snaps) drawTrapSnap(ag, col, q.trap.x, q.trap.y, q.trap.r, q.trap.rot, q.f.x, q.f.y, q.r, Math.min(1, (now - q.born) / SNAP_FX_MS));
      for (const m of s.missiles) drawMissile(ag, col, m.x, m.y, m.ang, m.trail, t);
      for (const q of s.bursts) drawMissileBurst(ag, col, q.x, q.y, (now - q.born) / BURST_FX_MS, q.seed);
      if (this.isLaser(owner) && this.phased(owner) && this.fighter(owner).visible && !this.fighter(owner).forceInvisible) {
        const f = this.fighter(owner);
        drawPhased(hg, col, f.x, f.y, this.bodyR(f), t, Math.max(0, 1 - (now - s.slipAt) / 260));
      }
      for (const b of s.beams) drawBeam(ag, col, b.segs, (now - b.born) / CLICK_FX_MS, false, false);
      for (const bl of s.blinks) drawPhoton(ag, col, bl.pts, (now - bl.born) / PHOTON_FX_MS, bl.seed);
      if (this.splicing(owner)) {
        const f = this.fighter(owner);
        const rise = Math.min(1, (now - s.splicerBorn) / 220, (s.splicerUntil - now) / 220);
        if (f.visible) drawRailgun(rg, col, f.x, f.y - RAIL_LIFT, s.splicerAng, RAIL_LEN, t, rise, f.alpha);
        drawSplicerBeam(ag, col, this.fromMuzzle(s.splicerSegs), t, rise);
        if (this.up(owner, 'q')) {
          drawCone(cg, col, f.x, f.y - RAIL_LIFT, s.splicerAng, CONE_HALF, CONE_LEN, t, rise);
          for (const [e, l] of s.locks) if (e.visible) drawLock(hg, col, e.x, e.y, this.bodyR(e), Math.min(1, l.heat / LOCK_MS), t);
        }
      }
    }

    for (const m of this.marks) {
      if (!m.f.visible) continue;
      drawMark(hg, this.col(m.by), m.f.x, m.f.y, this.bodyR(m.f), t, Math.min(1, (m.until - now) / 300));
    }

    // The aiming line — only the owner sees it.
    const me = this.api.player;
    if (this.isLaser('player') && this.alive(me)) {
      const p = this.api.pointer;
      const ang = Math.atan2(p.worldY - me.y, p.worldX - me.x);
      const m = this.muzzle('player', ang);
      const tr = this.trace('player', m.x, m.y, ang, 'click');
      drawAimLine(hg, this.pcol, tr.segs, t, me.getCooldownRatio(LASER_ID.refraction) >= 1);
    }
  }

  /** The Splicer's path with the stretch inside the barrel left off. */
  private fromMuzzle(segs: BeamSeg[]): BeamSeg[] {
    const s = segs[0];
    const len = s ? Math.hypot(s.x1 - s.x0, s.y1 - s.y0) : 0;
    const skip = RAIL_LEN - MUZZLE;
    if (len <= skip + 1) return segs;
    return [{ ...s, x0: s.x0 + (s.x1 - s.x0) / len * skip, y0: s.y0 + (s.y1 - s.y0) / len * skip }, ...segs.slice(1)];
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(false);
      av.setHold('gun', ang);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return Math.atan2(p.worldY - f.y, p.worldX - f.x);
    }
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d < bd) { bd = d; best = t; }
    }
    return best ? Math.atan2(best.y - f.y, best.x - f.x) : f.facingAngle;
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isLaser('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;

    // Right-click reverses the Splicer's sweep.
    const right = pointer.rightButtonDown();
    if (right && !this.prevRight) this.swapSplicer('player');
    this.prevRight = right;

    if (pointer.leftButtonDown()) p.castAbility(LASER_ID.refraction, ctx());
    // E again takes the field apart; with Lattice, a second field comes first if it is ready.
    if (just(eKey)) {
      const second = this.focus('player', 'lattice') && this.ownFields('player').length < LATTICE_FIELDS && p.getCooldownRatio(LASER_ID.field) >= 1;
      if (second || !this.reformField('player', mouseX, mouseY)) p.castAbility(LASER_ID.field, ctx());
    }
    if (just(rKey)) p.castAbility(LASER_ID.tripwire, ctx());
    if (just(fKey)) p.castAbility(LASER_ID.photon, ctx());
    if (just(qKey) && !this.splicing('player')) p.castAbility(LASER_ID.splice, ctx());
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === LASER_ID.splice && s.splicerUntil > time) return Math.max(0, s.splicerUntil - time) / SPLICER_MS;
    if (abilityId === LASER_ID.tripwire && s.trip) return Math.max(0, s.trip.until - time) / TRIP_MS;
    if (abilityId === LASER_ID.tripwire) {
      const tr = this.traps.find((q) => q.owner === 'player');
      if (tr) return Math.max(0, tr.until - time) / TRAP_MS;
    }
    if (abilityId === LASER_ID.field) {
      const fd = this.ownFields('player')[0];
      if (fd) return Math.max(0, fd.until - time) / (fd.until - fd.born);
    }
    return null;
  }

  /** Online pseudo-casts: anything `lzr-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('lzr-')) return false;
    const parts = id.split(':');
    const me = this.api.player;
    if (parts[0] === 'lzr-mk' && this.alive(me)) {
      // Their tripwire marked us: drawn here, the bonus is counted on their machine.
      const ms = Number(parts[1]);
      this.marks = this.marks.filter((m) => !(m.f === me && m.by === 'npc'));
      this.marks.push({ f: me, by: 'npc', until: this.now + (Number.isFinite(ms) ? ms : MARK_MS) });
    } else if (parts[0] === 'lzr-sw') {
      // Their Splicer reversed: take their angle and direction so the beams agree.
      const s = this.side('npc');
      const ang = Number(parts[1]);
      const dir = Number(parts[2]);
      if (Number.isFinite(ang)) s.splicerAng = Math.PI - ang;
      if (dir === 1 || dir === -1) s.splicerDir = -dir;
    } else {
      const s = this.side('npc');
      const n = parts.slice(1).map(Number);
      const mx = (x: number): number => this.api.width - x;
      if (parts[0] === 'lzr-bm') {
        const c = (parts[1] ?? '').split(',').map(Number);
        if (c.length < 4 || !c.every(Number.isFinite)) return true;
        const segs: BeamSeg[] = [];
        for (let i = 0; i + 3 < c.length; i += 2) segs.push({ x0: mx(c[i]), y0: c[i + 1], x1: mx(c[i + 2]), y1: c[i + 3], refl: i / 2 });
        const last = s.beams[s.beams.length - 1];
        if (last && this.now - last.born < 200) last.segs = segs; else s.toldPath = { segs, at: this.now };
        return true;
      }
      if (!n.every(Number.isFinite)) return true;
      if (parts[0] === 'lzr-pu' && n.length === 4 && n[0] >= 0 && n[0] < PULSERS) {
        const wall = n[1] < 2 ? 1 - n[1] : n[1];
        s.pulsers[n[0]] = { wall, u: n[1] < 2 ? n[2] : 1 - n[2], born: this.now, until: this.now + n[3], flashAt: -1e9 };
      } else if (parts[0] === 'lzr-rf' && n.length === 7) {
        const mine = this.ownFields('npc').filter((q) => q.kind === 'circle');
        const fd = mine.sort((a, b) => Math.hypot(a.x - mx(n[0]), a.y - n[1]) - Math.hypot(b.x - mx(n[0]), b.y - n[1]))[0]
          ?? this.makeField('npc', 'circle', mx(n[0]), n[1], FIELD_R, FIELD_MS / 2);
        this.startFlight('npc', fd, mx(n[2]), n[3], Math.PI - n[4], n[5], n[6]);
      } else if (parts[0] === 'lzr-hx' && n.length === 2 && this.alive(me)) {
        const tr = this.traps.find((q) => q.owner === 'npc')
          ?? { owner: 'npc' as const, x: mx(n[0]), y: n[1], r: TRAP_R, rot: 0, born: this.now, until: this.now };
        this.traps = this.traps.filter((q) => q.owner !== 'npc');
        this.shutHex('npc', me, tr);
      } else if (parts[0] === 'lzr-ms' && this.alive(me)) {
        this.launchMissile('npc', me);
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Walls → Refraction: search for a bank shot — the aim that reaches the target with the most
  //     reflections without crossing ourselves — before any straight shot.
  //   Laser Field → reflections: drop the field on the target; the bank-shot search then routes a
  //     laser into it (5 bounces inside), and the Splicer sweeping through it hits on every pass, up to ×4.
  //   Laser Field → chop: a hostile shot closing on us gets a field in its path.
  //   Tripwire → mark + reflection: lay the beam right across the target's row or column (instant
  //     mark), and the search counts the extra reflection of shooting through it.
  //   Splicer → right-click: reverse the sweep whenever the target is behind it (`npcSplicerShouldSwap`).
  //   Pulsers → bank shots: the search also tries the angle at every pulser, so a charged bounce is found.
  //   Field they have left → Disassembly: rebuilt pointing at them, and the search aims at the parts in the air.
  //   Field on them → Hex Trap: the tripwire goes into it, which shuts the hexagon at once.
  //   Field in reach → Phase Field: a rushed or hurt bot blinks into it, and then stays in it.
  //   Self-hits: every search scores our own crossing as a heavy penalty.

  /**
   * The best aim for a Refraction from the npc at `t`: the angle whose traced path deals the most
   * to the target net of what it would deal to us. Side-effect free.
   */
  npcBestAim(t: Fighter): { ang: number; score: number; refl: number } | null {
    const n = this.api.npc;
    let best: { ang: number; score: number; refl: number } | null = null;
    const direct = Math.atan2(t.y - n.y, t.x - n.x);
    const angles = [direct];
    const N = 72;
    for (let i = 0; i < N; i++) angles.push(i / N * Math.PI * 2);
    const s = this.sides.npc;
    for (const p of s.pulsers) if (p) { const at = this.pulserAt(p); angles.push(Math.atan2(at.y - n.y, at.x - n.x)); }
    if (s.flight) for (const q of this.partsNow(s.flight)) angles.push(Math.atan2(q.y - n.y, q.x - n.x));
    for (const ang of angles) {
      const m = this.muzzle('npc', ang);
      const tr = this.trace('npc', m.x, m.y, ang, 'click');
      let score = 0;
      let refl = -1;
      for (const h of tr.hits) {
        const d = this.hitDamage('npc', 'click', h);
        if (h.f === n) score -= d * 2;
        else if (h.f === t) { score += d; refl = h.refl; } else score += d * 0.5;
      }
      if (refl < 0) continue;
      if (!best || score > best.score) best = { ang, score, refl };
    }
    return best;
  }

  /** Whether the npc's sweeping beam is turning away from `t` (it should reverse). Side-effect free. */
  npcSplicerShouldSwap(t: Fighter): boolean {
    const s = this.sides.npc;
    if (!this.splicing('npc') || this.now < s.splicerSwapAt) return false;
    const n = this.api.npc;
    const to = Math.atan2(t.y - (n.y - RAIL_LIFT), t.x - n.x);
    const diff = Phaser.Math.Angle.Wrap(to - s.splicerAng);
    // Behind the sweep by more than a beam's width: turn back onto them.
    return diff * s.splicerDir < -0.12;
  }

  /** The blink that ends furthest from `t`: a long one can bounce right back at them. Side-effect free. */
  npcBestBlink(t: Fighter): number {
    const n = this.api.npc;
    let best = Math.atan2(n.y - t.y, n.x - t.x);
    let far = -1;
    for (let i = 0; i < 24; i++) {
      const ang = i / 24 * Math.PI * 2;
      const pts = this.photonPath(n.x, n.y, ang, PHOTON_DIST, this.bodyR(n) + 2);
      const e = pts[pts.length - 1];
      const d = Math.hypot(e.x - t.x, e.y - t.y);
      if (d > far) { far = d; best = ang; }
    }
    return best;
  }

  /** F+: the angle whose blink lands in its own field, or null. Side-effect free. */
  npcPhaseBlink(): number | null {
    if (!this.up('npc', 'f') || this.phased('npc')) return null;
    const n = this.api.npc;
    for (const fd of this.ownFields('npc')) {
      const ang = Math.atan2(fd.y - n.y, fd.x - n.x);
      if (this.blinkInto('npc', this.photonPath(n.x, n.y, ang, PHOTON_DIST, this.bodyR(n) + 2))) return ang;
    }
    return null;
  }

  /** A hostile shot that will cross near the npc soon, or null. Side-effect free. */
  npcIncomingShot(): Projectile | null {
    if (this.api.isInvasion) return null;
    const n = this.api.npc;
    const group = this.api.projectiles;
    if (!group) return null;
    for (const obj of group.getChildren()) {
      if (!(obj instanceof Projectile) || !obj.active || !obj.isFromPlayer || obj.isHeal || this.chopped.has(obj)) continue;
      const body = obj.body as Phaser.Physics.Arcade.Body | null;
      if (!body) continue;
      const fx = n.x - obj.x;
      const fy = n.y - obj.y;
      const d = Math.hypot(fx, fy);
      if (d > 320 || d < 70) continue;
      const v = Math.hypot(body.velocity.x, body.velocity.y);
      if (v < 1) continue;
      const dot = (fx * body.velocity.x + fy * body.velocity.y) / (d * v);
      if (dot > 0.94) return obj;
    }
    return null;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const aimAt = (ang: number): [number, number] => {
      const err = (Math.random() - 0.5) * this.api.npcSlack * 0.12;
      return [b.self.x + Math.cos(ang + err) * 120, b.self.y + Math.sin(ang + err) * 120];
    };
    const t = b.target;
    const self = b.self;
    const s = this.sides.npc;
    const bounds = this.api.bounds;

    // The Splicer's right-click: keep the sweep on them.
    if (this.npcSplicerShouldSwap(t)) this.swapSplicer('npc');

    // Rushed: blink away.
    if (b.dist < 140 || (b.hpRatio < 0.35 && b.dist < 240)) {
      const away = this.npcPhaseBlink() ?? this.npcBestBlink(t);
      const c = cast(LASER_ID.photon, self.x + Math.cos(away) * 200, self.y + Math.sin(away) * 200);
      if (c) return c;
    }

    if (!b.skipSpecials) {
      // A field on them and Hex Trap: the wire goes into it, and shuts on them at once.
      const under = this.ownFields('npc').find((fd) => touches(fd, t.x, t.y, 60));
      if (under && this.up('npc', 'r') && !touches(under, self.x, self.y)) {
        const c = cast(LASER_ID.tripwire, under.x, under.y);
        if (c) return c;
      }
      // Hurt, with a field in reach: step into it.
      if (b.hpRatio < 0.6) {
        const ang = this.npcPhaseBlink();
        const c = ang === null ? null : cast(LASER_ID.photon, self.x + Math.cos(ang) * 200, self.y + Math.sin(ang) * 200);
        if (c) return c;
      }
      // They have walked out of it, and the click is up in time: bring it over and shoot the parts.
      if (!under && b.dist < 420 && self.getCooldownRatio(LASER_ID.refraction) > 0.6) this.reformField('npc', t.x, t.y);
      const fieldReady = self.getCooldownRatio(LASER_ID.field) >= 1 && !s.flight;
      // A shot closing on us: chop it with a field in its path.
      const shot = fieldReady ? this.npcIncomingShot() : null;
      if (shot) {
        const c = cast(LASER_ID.field, (shot.x + self.x) / 2, (shot.y + self.y) / 2);
        if (c) return c;
      }
      const splicerReady = self.getCooldownRatio(LASER_ID.splice) >= 1 && !this.splicing('npc');
      // A field on them first, so the Splicer (and the bank shots) bounce inside it.
      const fieldOnThem = this.fields.some((fd) => fd.owner === 'npc' && touches(fd, t.x, t.y));
      if (fieldReady && !fieldOnThem && b.dist < 650) {
        const c = cast(LASER_ID.field, t.x, t.y);
        if (c) return c;
      }
      // Splicer: start the sweep right on them (best with the field on them).
      if (splicerReady && b.dist < 700 && (fieldOnThem || !fieldReady)) {
        const ang = Math.atan2(t.y - (self.y - RAIL_LIFT), t.x - self.x);
        const c = cast(LASER_ID.splice, self.x + Math.cos(ang) * 120, self.y + Math.sin(ang) * 120);
        if (c) return c;
      }
      // Tripwire across the target's row (or column), from the nearer side wall.
      if (!s.trip && b.dist > 120) {
        const horizontal = Math.abs(t.x - self.x) > Math.abs(t.y - self.y);
        const wx = horizontal ? (self.x < (bounds.left + bounds.right) / 2 ? bounds.left : bounds.right) : t.x;
        const wy = horizontal ? t.y : (self.y < (bounds.top + bounds.bottom) / 2 ? bounds.top : bounds.bottom);
        const c = cast(LASER_ID.tripwire, wx, wy);
        if (c) return c;
      }
    }

    // Keep sniper distance.
    const want = 380;
    const home = this.phased('npc') ? this.fields.find((fd) => fd.kind === 'phase' && fd.owner === 'npc') : null;
    if (home) {
      // Phased: stay in it, on the side away from them.
      const a = Math.atan2(home.y - t.y, home.x - t.x);
      b.moveToward(home.x + Math.cos(a) * home.r * 0.5, home.y + Math.sin(a) * home.r * 0.5, 14);
    } else if (b.dist < want - 90) {
      const away = Math.atan2(self.y - t.y, self.x - t.x);
      const gx = Phaser.Math.Clamp(self.x + Math.cos(away) * 160, bounds.left + 40, bounds.right - 40);
      const gy = Phaser.Math.Clamp(self.y + Math.sin(away) * 160, bounds.top + 40, bounds.bottom - 40);
      b.moveToward(gx, gy, 10);
    } else if (b.dist > want + 160) {
      b.moveToward(t.x, t.y, want);
    }

    if (self.getCooldownRatio(LASER_ID.refraction) < 1) return null;
    const best = this.npcBestAim(t);
    if (best && best.score > 0) {
      const [x, y] = aimAt(best.ang);
      return cast(LASER_ID.refraction, x, y);
    }
    return null;
  }
}
