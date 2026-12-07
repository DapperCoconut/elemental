import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar, ColorFn } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { findElementDef } from '../../data/ElementRoster';
import {
  AT, AtomAvatar, RING_TILTS, drawAtom, drawBlast, drawBond, drawElectron, drawFluorine, drawFlyingElectron,
  drawInterior, drawNucleus, drawRing, drawTinySelf, mix, orbitPoint,
} from './AtomVisuals';

const BOTH: Owner[] = ['player', 'npc'];
const TAU = Math.PI * 2;

export const ATOM_ELEMENT_ID = 'atom';
export const ATOM_ID = {
  electron: 'atom-electron',
  chaos: 'atom-chaos',
  fluorine: 'atom-fluorine',
  bond: 'atom-bond',
  intrusion: 'atom-intrusion',
};

// ── Atomic Manipulation (passive) ─────────────────────────────────────────────
export const SIZE_MIN = 0.35;
export const SIZE_MAX = 1.5;
/** One wheel notch. */
const SIZE_STEP = 0.1;
/** Per second while an arrow key is held. */
const SIZE_RATE = 1.2;
/** How fast the body eases to the size asked for. */
const SIZE_EASE = 10;
/** Online: at most one size relay this often. */
const SIZE_SEND_MS = 120;

// ── Electron Attraction (Click) ───────────────────────────────────────────────
const CLICK_CAP = 8;
/** Drained electrons may push the orbit past the click cap, up to this. */
const ORBIT_CAP = 12;
const ELECTRON_SPIN = 3.6;
/** Damage at the smallest and largest size. */
const ELECTRON_DMG_MIN = 3;
const ELECTRON_DMG_MAX = 8;
/** Orbit radius past the body's edge at the largest size, plus this much more at the smallest. */
const ORBIT_PAD = 12;
const ORBIT_EXTRA = 50;
const ELECTRON_FLY_MS = 220;

// ── Subatomic Chaos (E) ───────────────────────────────────────────────────────
const ATOM_SPEED = 380;
const ATOM_DAMP = 0.55;
const ATOM_JITTER = 70;
const ATOM_MIN_DRIFT = 28;
const NUC_R = 11;
const ATOM_ORBIT = 30;
const ATOM_ELECTRONS = 4;
const ATOM_ELECTRON_DMG = 6;
/** One enemy can strip at most one electron off one atom this often. */
const ATOM_HIT_GAP_MS = 300;
const ATOM_LIFE_MS = 15000;
const ATOM_MAX = 4;
/** A launched atom is "live" this long: hitting another atom then sets both off. */
const ATOM_LIVE_MS = 1400;
const COLLAPSE_DELAY_MS = 260;
const COLLAPSE_R = 80;
const COLLAPSE_DMG = 14;
const CLASH_R = 100;
const CLASH_DMG = 24;
const PUSH_KICK = 90;

// ── Fluorine Drain (R) ────────────────────────────────────────────────────────
const DRAIN_RANGE = 340;
const DRAIN_HALF = 0.62;
const DRAIN_MS = 500;
const DRAIN_BODY_DMG = 4;
const FLY_HOME_MS = 420;

// ── Bondsmith (F) ─────────────────────────────────────────────────────────────
const BOND_RANGE = 300;
const BOND_R = 95;
const BOND_SPIN = 3.0;
const BOND_HP = 45;
const BOND_SMASH_DMG = 10;
const BOND_SMASH_COST = 12;
const BOND_HIT_GAP_MS = 550;
const BOND_REEL_MS = 400;

// ── Intrusion (Q) ─────────────────────────────────────────────────────────────
const INTRUDE_RANGE = 380;
const INTRUDE_AIM_SNAP = 160;
const LEAP_MS = 380;
const INSIDE_MS = 8000;
/** The inside of a body, in its own coordinates (drawn centred on the screen at 1:1). */
const IR = 250;
const ME_R = 9;
const ME_SPEED = 230;
const INNER_ATOMS = 7;
const INNER_NUC_R = 10;
const INNER_ORBIT = 24;
const INNER_SPAWN_MS = 1200;
const STEAL_E_DMG = 2;
const STEAL_ATOM_DMG = 5;
const BLOW_PENDING = 8;
const CHAIN_R = 85;
const STASH_CAP = 10;
const THROW_SPEED = 460;
const THROW_GAP_MS = 180;
const THROW_LIFE = 0.9;

interface Pt { x: number; y: number }

interface Electron { ring: number; ph: number; born: number; fx: number; fy: number }

interface FreeAtom {
  owner: Owner;
  x: number; y: number; vx: number; vy: number;
  /** One phase per live electron; the ring is the index mod 3. */
  electrons: number[];
  spin: number;
  born: number;
  liveUntil: number;
  seed: number;
  hits: Map<Fighter, number>;
  /** When the last electron went: it collapses a beat later. */
  bareAt: number;
  bond: Bond | null;
  dead: boolean;
}

interface Bond { owner: Owner; atom: FreeAtom; hp: number; ang: number; r: number; t0: number; hits: Map<Fighter, number> }

interface Flyer { owner: Owner; sx: number; sy: number; t0: number; ms: number }

interface Fx { kind: 'blast' | 'pop'; owner: Owner; x: number; y: number; r: number; born: number; ms: number; seed: number; big: boolean }

interface InnerAtom { x: number; y: number; vx: number; vy: number; electrons: number[]; seed: number; dead: boolean; born: number }
interface InnerShot { x: number; y: number; vx: number; vy: number; life: number }
interface InnerFx { x: number; y: number; born: number; big: boolean; seed: number }

interface Intrusion {
  victim: Fighter;
  phase: 'leap' | 'inside';
  t0: number;
  until: number;
  sx: number; sy: number;
  body: number;
  me: { x: number; y: number; vx: number; vy: number; face: number };
  atoms: InnerAtom[];
  shots: InnerShot[];
  fx: InnerFx[];
  stash: number;
  pending: number;
  nextThrowAt: number;
  nextSpawnAt: number;
  botThinkAt: number;
  botGoal: Pt | null;
  wasInvisible: boolean;
  hidden: boolean;
}

interface Side {
  size: number;
  sizeTarget: number;
  applied: number;
  sentSize: number;
  sizeSentAt: number;
  electrons: Electron[];
  drainUntil: number;
  drainAng: number;
  bond: Bond | null;
  intr: Intrusion | null;
}
const makeSide = (): Side => ({
  size: 1, sizeTarget: 1, applied: 1, sentSize: 1, sizeSentAt: 0, electrons: [],
  drainUntil: 0, drainAng: 0, bond: null, intr: null,
});

/**
 * Atom — a fighter who is an atom. See `src/elements/atom.ts`.
 *
 * - **Atomic Manipulation** (passive): the wheel or ↑/↓ set the body's size, 0.35×–1.5×
 *   (`Fighter.atomSizeMult`; the rig through `setRigScale`). Big: harder-hitting electrons on a
 *   tight orbit. Small: weaker electrons on a wide one.
 * - **Electron Attraction**: an electron joins the orbit (8 from the click, 12 with drained ones);
 *   tilted rings, the atom-symbol look. An electron that touches an enemy hits and is used up.
 * - **Subatomic Chaos**: a kit-owned free atom with 4 electrons drifts and bounces, shoved by any
 *   body; electrons strip off on enemies; bare, it collapses in a blast. A freshly launched atom
 *   that meets another sets both off in a bigger blast.
 * - **Fluorine Drain**: a cone tears one electron off every atom in it (anyone's) and off every
 *   enemy body in it; they fly home into the orbit. An atom drained bare blows for the drainer.
 * - **Bondsmith**: the nearest atom in reach is bonded and swung round the caster; it smashes foes
 *   until the bond (45 hp: smashes and enemy AoEs wear it) breaks or the atom collapses.
 * - **Intrusion**: leap into an enemy for 8s (`Fighter.atomInside`: hidden, body off, unhittable).
 *   The player sees the inside of the body; stealing electrons and bare atoms hurts now, blowing
 *   atoms up with thrown electrons banks damage dealt on the way out.
 *
 * Online, casts replay on both machines; the owner's sim alone deals damage. Relay: `atm-sz:N`
 * (the owner's size ×100). Invasion: `api.enemies`.
 */
export class AtomKit implements KitModule {
  readonly id = ATOM_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: ColorFn;
  private readonly ncol: ColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private backGfx: Phaser.GameObjects.Graphics | null = null;
  private fxGfx: Phaser.GameObjects.Graphics | null = null;
  private topGfx: Phaser.GameObjects.Graphics | null = null;
  private overlay: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private atoms: FreeAtom[] = [];
  private flyers: Flyer[] = [];
  private fx: Fx[] = [];
  private t = 0;

  private keyUp: Phaser.Input.Keyboard.Key | null = null;
  private keyDown: Phaser.Input.Keyboard.Key | null = null;
  private wheelHooked = false;
  private readonly onWheel = (_p: unknown, _o: unknown, _dx: number, dy: number): void => {
    if (!this.isAtom('player') || !dy) return;
    const s = this.side('player');
    s.sizeTarget = Phaser.Math.Clamp(s.sizeTarget - Math.sign(dy) * SIZE_STEP, SIZE_MIN, SIZE_MAX);
  };

  constructor(api: KitArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): ColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private atomAv(owner: Owner): AtomAvatar | null { const a = this.avatar(owner); return a instanceof AtomAvatar ? a : null; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }

  private isAtom(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === ATOM_ELEMENT_ID : this.api.npcElementId === ATOM_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f) && !f.glassAway && !f.atomInside);
  }

  /** Every body on the floor that can shove an atom about. */
  private shovers(): Fighter[] {
    const out = new Set<Fighter>();
    for (const f of [this.api.player, this.api.npc, ...this.api.enemies]) {
      if (this.alive(f) && !f.glassAway && !f.atomInside && (f.body as Phaser.Physics.Arcade.Body | null)?.enable) out.add(f);
    }
    return [...out];
  }

  private send(id: string): void { if (this.online) this.api.broadcast(id); }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = this.atomAv(owner);
    if (av) av.flare = 1;
  }

  private clamp(x: number, y: number, pad: number): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private hurt(owner: Owner, f: Fighter, dmg: number, x: number, y: number, aoe = false): void {
    if (!this.simulates(owner) || !this.alive(f) || dmg <= 0) return;
    f.takeDamage(Math.max(1, Math.round(dmg)), { source: this.fighter(owner), sourceX: x, sourceY: y, aoe });
  }

  private blast(owner: Owner, x: number, y: number, r: number, dmg: number, big: boolean): void {
    for (const e of this.targetsOf(owner)) {
      if (Math.hypot(e.x - x, e.y - y) <= r + this.bodyR(e) * 0.6) this.hurt(owner, e, dmg, x, y, true);
    }
    if (this.simulates(owner)) this.api.notifyAoe(x, y, r, owner, dmg);
    this.fx.push({ kind: 'blast', owner, x, y, r, born: this.now, ms: big ? 620 : 460, seed: Math.random() * TAU, big });
    // The blast shoves every loose atom away.
    for (const a of this.atoms) {
      if (a.dead || a.bond) continue;
      const d = Math.hypot(a.x - x, a.y - y);
      if (d > r * 1.4 || d < 1) continue;
      const k = (1 - d / (r * 1.4)) * 320;
      a.vx += ((a.x - x) / d) * k;
      a.vy += ((a.y - y) / d) * k;
    }
    this.sfx(owner, big ? 'explosion-medium' : 'explosion-small', x, big ? 1 : 1.2, big ? 0.6 : 0.45);
    this.api.scene.cameras.main.shake(big ? 160 : 90, big ? 0.005 : 0.003);
  }

  private nearestTarget(owner: Owner, x: number, y: number, within = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bd = within;
    for (const f of this.targetsOf(owner)) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  private aimAt(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return { x: p.worldX, y: p.worldY };
    }
    const tg = this.nearestTarget(owner, f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    const a = this.aimAt(owner);
    return a.x === f.x && a.y === f.y ? f.facingAngle : Math.atan2(a.y - f.y, a.x - f.x);
  }

  // ── Size ───────────────────────────────────────────────────────────────────

  /** 0 at the smallest size, 1 at the largest. */
  private sizeK(owner: Owner): number {
    return (this.side(owner).size - SIZE_MIN) / (SIZE_MAX - SIZE_MIN);
  }

  /** How far out this side's electrons orbit: tight when big, wide when small. */
  orbitR(owner: Owner): number {
    const f = this.fighter(owner);
    return (f ? this.bodyR(f) : 20) + ORBIT_PAD + ORBIT_EXTRA * (1 - this.sizeK(owner));
  }

  electronDmg(owner: Owner): number {
    return ELECTRON_DMG_MIN + (ELECTRON_DMG_MAX - ELECTRON_DMG_MIN) * this.sizeK(owner);
  }

  /** Set the size this side is easing toward (the bot, and the online relay). */
  setSizeTarget(owner: Owner, v: number): void {
    this.side(owner).sizeTarget = Phaser.Math.Clamp(v, SIZE_MIN, SIZE_MAX);
  }

  private tickSize(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!f) return;
    const atom = this.isAtom(owner);
    const leap = s.intr?.phase === 'leap' ? Math.min(1, (this.now - s.intr.t0) / LEAP_MS) : 0;
    const want = atom ? s.sizeTarget : 1;
    s.size += (want - s.size) * Math.min(1, SIZE_EASE * dt);
    if (Math.abs(want - s.size) < 0.002) s.size = want;
    // Leaping in, the body shrinks to a speck.
    const shown = s.size * (1 - leap * 0.85);
    if (Math.abs(shown - s.applied) > 0.004 || (shown === 1 && s.applied !== 1)) {
      s.applied = shown;
      f.atomSizeMult = shown;
      if (f.active && f.body) f.applySizeMult();
    }
    this.avatar(owner)?.setRigScale(shown);
    if (owner === 'player' && atom && this.online && Math.abs(s.sizeTarget - s.sentSize) > 0.005 && this.now - s.sizeSentAt >= SIZE_SEND_MS) {
      s.sentSize = s.sizeTarget;
      s.sizeSentAt = this.now;
      this.send(`atm-sz:${Math.round(s.sizeTarget * 100)}`);
    }
  }

  // ── State reads ────────────────────────────────────────────────────────────

  electronCount(owner: Owner): number { return this.side(owner).electrons.length; }
  intruding(owner: Owner): boolean { return !!this.side(owner).intr; }
  private inside(owner: Owner): boolean { return this.side(owner).intr?.phase === 'inside'; }

  canClick(owner: Owner): boolean { return !this.intruding(owner) && this.side(owner).electrons.length < CLICK_CAP; }

  /** The atom Bondsmith would take: the nearest in reach not already ours. */
  bondPick(owner: Owner): FreeAtom | null {
    const f = this.fighter(owner);
    if (!this.alive(f)) return null;
    let best: FreeAtom | null = null;
    let bd = BOND_RANGE;
    for (const a of this.atoms) {
      if (a.dead || a.bareAt) continue;
      if (a.bond && a.bond.owner === owner) continue;
      const d = Math.hypot(a.x - f.x, a.y - f.y);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }

  /** Who Intrusion would jump into: the enemy nearest the aim, else nearest the caster, in reach. */
  intrusionTarget(owner: Owner, tx: number, ty: number): Fighter | null {
    const f = this.fighter(owner);
    if (!this.alive(f)) return null;
    const inReach = this.targetsOf(owner).filter((e) => Math.hypot(e.x - f.x, e.y - f.y) <= INTRUDE_RANGE);
    let best: Fighter | null = null;
    let bd = INTRUDE_AIM_SNAP;
    for (const e of inReach) {
      const d = Math.hypot(e.x - tx, e.y - ty);
      if (d < bd) { bd = d; best = e; }
    }
    if (best) return best;
    bd = Infinity;
    for (const e of inReach) {
      const d = Math.hypot(e.x - f.x, e.y - f.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: an electron joins the orbit. */
  doElectron(owner: Owner): void {
    if (!this.canClick(owner)) return;
    const s = this.side(owner);
    const f = this.fighter(owner);
    const av = this.avatar(owner);
    const hand = av ? av.castHand() : { x: f.x, y: f.y };
    s.electrons.push({ ring: s.electrons.length % 3, ph: Math.random() * TAU, born: this.now, fx: hand.x, fy: hand.y });
    av?.play('punch', this.aimOf(owner));
    this.flare(owner);
    this.sfx(owner, 'zap', f.x, 1.7, 0.3);
  }

  /** E: launch a free atom. */
  doChaos(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const mine = this.atoms.filter((a) => !a.dead && a.owner === owner && !a.bond);
    if (mine.length >= ATOM_MAX) this.collapse(mine[0]);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const off = this.bodyR(f) + NUC_R + 6;
    const p = this.clamp(f.x + Math.cos(ang) * off, f.y + Math.sin(ang) * off, NUC_R + 2);
    const electrons: number[] = [];
    for (let i = 0; i < ATOM_ELECTRONS; i++) electrons.push((i / ATOM_ELECTRONS) * TAU + Math.random() * 0.4);
    this.atoms.push({
      owner, x: p.x, y: p.y, vx: Math.cos(ang) * ATOM_SPEED, vy: Math.sin(ang) * ATOM_SPEED, electrons,
      spin: Math.random() * TAU, born: this.now, liveUntil: this.now + ATOM_LIVE_MS, seed: Math.random() * 10,
      hits: new Map(), bareAt: 0, bond: null, dead: false,
    });
    this.avatar(owner)?.play('punch', ang);
    this.flare(owner);
    this.sfx(owner, 'plasma-arc', f.x, 1.3, 0.45);
    this.sfx(owner, 'whoosh', f.x, 1.2, 0.3);
  }

  /** R: the fluorine atom comes out and rips an electron off everything in the cone. */
  doFluorine(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.drainUntil = this.now + DRAIN_MS;
    s.drainAng = ang;
    const inCone = (x: number, y: number, pad: number): boolean => {
      const d = Math.hypot(x - f.x, y - f.y);
      if (d > DRAIN_RANGE + pad) return false;
      return d < 16 || Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - f.y, x - f.x) - ang)) <= DRAIN_HALF + Math.atan2(pad, Math.max(d, 1));
    };
    for (const a of this.atoms) {
      if (a.dead || !a.electrons.length || !inCone(a.x, a.y, NUC_R)) continue;
      const ph = a.electrons.pop()!;
      const p = orbitPoint(a.x, a.y, ATOM_ORBIT, RING_TILTS[a.electrons.length % 3] + a.spin, ph);
      this.flyers.push({ owner, sx: p.x, sy: p.y, t0: this.now, ms: FLY_HOME_MS });
      // Drained bare, it blows for whoever drained it.
      if (!a.electrons.length) a.owner = owner;
    }
    for (const e of this.targetsOf(owner)) {
      if (!inCone(e.x, e.y, this.bodyR(e))) continue;
      // Another Atom loses one of its own orbiting electrons; anyone else gives one up from inside.
      const other: Owner | null = e === this.api.npc ? 'npc' : e === this.api.player ? 'player' : null;
      if (other && other !== owner && this.isAtom(other) && this.side(other).electrons.length) this.side(other).electrons.pop();
      this.hurt(owner, e, DRAIN_BODY_DMG, f.x, f.y);
      this.flyers.push({ owner, sx: e.x, sy: e.y, t0: this.now, ms: FLY_HOME_MS + 80 });
    }
    const av = this.atomAv(owner);
    if (av) av.draining = 1;
    this.avatar(owner)?.play('raise', ang);
    this.sfx(owner, 'magnet-pull', f.x, 1.3, 0.5);
    this.sfx(owner, 'dark-drain', f.x, 1.4, 0.35);
  }

  /** F: bond the nearest atom in reach and swing it round. */
  doBond(owner: Owner): void {
    const a = this.bondPick(owner);
    const f = this.fighter(owner);
    if (!a || !this.alive(f)) return;
    const s = this.side(owner);
    if (s.bond) this.breakBond(s.bond, false);
    if (a.bond) this.breakBond(a.bond, false);
    const bond: Bond = {
      owner, atom: a, hp: BOND_HP, ang: Math.atan2(a.y - f.y, a.x - f.x), r: Math.hypot(a.x - f.x, a.y - f.y),
      t0: this.now, hits: new Map(),
    };
    a.bond = bond;
    a.owner = owner;
    a.liveUntil = 0;
    a.born = this.now;
    s.bond = bond;
    this.avatar(owner)?.play('clap', bond.ang);
    this.flare(owner);
    this.sfx(owner, 'chain', a.x, 1.4, 0.5);
    this.sfx(owner, 'electric-charge', f.x, 1.2, 0.35);
  }

  /** Q: leap into an enemy. */
  doIntrusion(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.intr || !this.alive(f)) return;
    const v = this.intrusionTarget(owner, tx, ty);
    if (!v) return;
    if (s.bond) this.breakBond(s.bond, false);
    s.intr = {
      victim: v, phase: 'leap', t0: this.now, until: 0, sx: f.x, sy: f.y, body: this.bodyColorOf(v),
      me: { x: 0, y: IR * 0.6, vx: 0, vy: 0, face: -Math.PI / 2 }, atoms: [], shots: [], fx: [],
      stash: 0, pending: 0, nextThrowAt: 0, nextSpawnAt: 0, botThinkAt: 0, botGoal: null,
      wasInvisible: f.forceInvisible, hidden: false,
    };
    for (let i = 0; i < INNER_ATOMS; i++) s.intr.atoms.push(this.innerAtom(i));
    this.avatar(owner)?.play('dash', Math.atan2(v.y - f.y, v.x - f.x));
    this.flare(owner);
    this.sfx(owner, 'teleport', f.x, 1.5, 0.5);
    this.sfx(owner, 'boing', f.x, 1.6, 0.3);
  }

  private bodyColorOf(f: Fighter): number {
    const husk = (f as unknown as { variant?: { color?: number } }).variant;
    if (husk && typeof husk.color === 'number') return husk.color;
    const id = f === this.api.npc ? this.api.npcElementId : f === this.api.player ? this.api.elementId : null;
    return (id && findElementDef(id)?.color) || 0xc0506a;
  }

  private innerAtom(i: number): InnerAtom {
    const a = i * 2.4 + Math.random() * 0.6;
    const d = IR * (0.2 + Math.random() * 0.6);
    const n = 2 + Math.floor(Math.random() * 3);
    const electrons: number[] = [];
    for (let k = 0; k < n; k++) electrons.push((k / n) * TAU + Math.random());
    const sp = 25 + Math.random() * 35;
    const dir = Math.random() * TAU;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, vx: Math.cos(dir) * sp, vy: Math.sin(dir) * sp, electrons, seed: Math.random() * 10, dead: false, born: this.now };
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const owner of BOTH) {
      const intr = this.sides[owner].intr;
      if (intr?.hidden) this.unhide(owner, intr, false);
      const f = this.fighter(owner);
      // On a rematch these are the old, destroyed bodies: only write plain fields on them.
      if (f) { f.atomSizeMult = 1; f.atomInside = false; if (f.active && f.body) f.applySizeMult(); }
    }
    this.sides = { player: makeSide(), npc: makeSide() };
    this.atoms = [];
    this.flyers = [];
    this.fx = [];
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.unhookWheel();
    this.keyUp = this.keyDown = null;
    this.destroyLayers();
  }

  private hookWheel(): void {
    if (this.wheelHooked) return;
    this.wheelHooked = true;
    const scene = this.api.scene;
    scene.input.on('wheel', this.onWheel);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.unhookWheel());
  }

  private unhookWheel(): void {
    if (!this.wheelHooked) return;
    this.wheelHooked = false;
    this.api.scene?.input?.off('wheel', this.onWheel);
  }

  private destroyLayers(): void {
    for (const g of [this.backGfx, this.fxGfx, this.topGfx, this.overlay]) g?.destroy();
    this.backGfx = this.fxGfx = this.topGfx = this.overlay = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.backGfx) this.backGfx = scene.add.graphics().setDepth(5.7);
    if (!this.fxGfx) this.fxGfx = scene.add.graphics().setDepth(6.4);
    if (!this.topGfx) this.topGfx = scene.add.graphics().setDepth(9.4);
    // The inside of a body: over the whole floor, under the HUD (depth 20+).
    if (!this.overlay) this.overlay = scene.add.graphics().setDepth(19.5).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new AtomAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isAtom('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isAtom('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isAtom('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isAtom('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isAtom('player') || this.isAtom('npc')) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    if (this.sides.player.intr || this.sides.npc.intr) return false;
    if (this.sides.player.applied !== 1 || this.sides.npc.applied !== 1) return false;
    return !(this.atoms.length || this.flyers.length || this.fx.length);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.backGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    if (this.isAtom('player')) this.hookWheel();

    for (const owner of BOTH) {
      this.tickSize(owner, dt);
      this.tickOrbit(owner, dt);
      this.tickBond(owner, dt);
      this.tickIntrusion(owner, dt);
    }
    this.tickAtoms(dt);
    this.tickFlyers();

    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.draw();
    this.updateAvatars(delta);
  }

  /** The electrons round a fighter: spin, and strike any enemy they pass through. */
  private tickOrbit(owner: Owner, dt: number): void {
    const s = this.side(owner);
    if (!s.electrons.length) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) { s.electrons = []; return; }
    if (s.intr) return;
    const r = this.orbitR(owner);
    const dmg = this.electronDmg(owner);
    const spin = this.t * 0.5;
    const targets = this.targetsOf(owner);
    for (let i = s.electrons.length - 1; i >= 0; i--) {
      const e = s.electrons[i];
      e.ph += ELECTRON_SPIN * dt * (1 + (2 - e.ring) * 0.08);
      if (this.now - e.born < ELECTRON_FLY_MS) continue;
      const p = orbitPoint(f.x, f.y, r, RING_TILTS[e.ring] + spin, e.ph);
      for (const tg of targets) {
        if (Math.hypot(tg.x - p.x, tg.y - p.y) > this.bodyR(tg) + 4) continue;
        this.hurt(owner, tg, dmg, p.x, p.y);
        s.electrons.splice(i, 1);
        this.fx.push({ kind: 'pop', owner, x: p.x, y: p.y, r: 14, born: this.now, ms: 240, seed: Math.random() * TAU, big: false });
        this.sfx(owner, 'zap', p.x, 2, 0.3);
        break;
      }
    }
  }

  private tickAtoms(dt: number): void {
    const b = this.api.bounds;
    const now = this.now;
    const bodies = this.shovers();
    for (const a of this.atoms) {
      if (a.dead) continue;
      a.spin += dt * 0.6;
      for (let i = 0; i < a.electrons.length; i++) a.electrons[i] += dt * 4.2 * (1 + (i % 3) * 0.1);
      if (!a.bond) {
        // Free: drift, jitter, damp, bounce.
        a.vx += (Math.random() - 0.5) * ATOM_JITTER * dt * 2;
        a.vy += (Math.random() - 0.5) * ATOM_JITTER * dt * 2;
        const damp = Math.exp(-ATOM_DAMP * dt);
        a.vx *= damp;
        a.vy *= damp;
        const sp = Math.hypot(a.vx, a.vy);
        if (sp < ATOM_MIN_DRIFT) {
          const dir = sp > 1 ? Math.atan2(a.vy, a.vx) : Math.random() * TAU;
          a.vx = Math.cos(dir) * ATOM_MIN_DRIFT;
          a.vy = Math.sin(dir) * ATOM_MIN_DRIFT;
        }
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        if (a.x < b.left + NUC_R) { a.x = b.left + NUC_R; a.vx = Math.abs(a.vx) * 0.92; }
        if (a.x > b.right - NUC_R) { a.x = b.right - NUC_R; a.vx = -Math.abs(a.vx) * 0.92; }
        if (a.y < b.top + NUC_R) { a.y = b.top + NUC_R; a.vy = Math.abs(a.vy) * 0.92; }
        if (a.y > b.bottom - NUC_R) { a.y = b.bottom - NUC_R; a.vy = -Math.abs(a.vy) * 0.92; }
        // Any body shoves it.
        for (const f of bodies) {
          const d = Math.hypot(a.x - f.x, a.y - f.y);
          const min = this.bodyR(f) + NUC_R;
          if (d >= min || d < 0.01) continue;
          const nx = (a.x - f.x) / d;
          const ny = (a.y - f.y) / d;
          a.x = f.x + nx * min;
          a.y = f.y + ny * min;
          const fv = f.body as Phaser.Physics.Arcade.Body | null;
          const rel = (a.vx - (fv?.velocity.x ?? 0)) * nx + (a.vy - (fv?.velocity.y ?? 0)) * ny;
          const kick = Math.max(0, -rel) + PUSH_KICK;
          a.vx += nx * kick;
          a.vy += ny * kick;
        }
      }
      // Electrons strip off on the owner's enemies.
      if (a.electrons.length && !a.bareAt) {
        for (const e of this.targetsOf(a.owner)) {
          if (now < (a.hits.get(e) ?? 0)) continue;
          let hitAt = -1;
          for (let i = 0; i < a.electrons.length; i++) {
            const p = orbitPoint(a.x, a.y, ATOM_ORBIT, RING_TILTS[i % 3] + a.spin, a.electrons[i]);
            if (Math.hypot(e.x - p.x, e.y - p.y) <= this.bodyR(e) + 4) { hitAt = i; break; }
          }
          if (hitAt < 0) continue;
          const p = orbitPoint(a.x, a.y, ATOM_ORBIT, RING_TILTS[hitAt % 3] + a.spin, a.electrons[hitAt]);
          a.electrons.splice(hitAt, 1);
          a.hits.set(e, now + ATOM_HIT_GAP_MS);
          this.hurt(a.owner, e, ATOM_ELECTRON_DMG, p.x, p.y);
          this.fx.push({ kind: 'pop', owner: a.owner, x: p.x, y: p.y, r: 14, born: now, ms: 240, seed: Math.random() * TAU, big: false });
          this.sfx(a.owner, 'zap', p.x, 1.8, 0.3);
          if (!a.electrons.length) break;
        }
      }
      if (!a.electrons.length && !a.bareAt) a.bareAt = now;
      if (a.bareAt && now - a.bareAt >= COLLAPSE_DELAY_MS) { this.collapse(a); continue; }
      if (!a.bond && now - a.born >= ATOM_LIFE_MS) { this.collapse(a); continue; }
    }
    // Atom on atom: a live one sets both off; otherwise they bounce.
    for (let i = 0; i < this.atoms.length; i++) {
      const a = this.atoms[i];
      if (a.dead) continue;
      for (let j = i + 1; j < this.atoms.length; j++) {
        const c = this.atoms[j];
        if (c.dead) continue;
        const d = Math.hypot(a.x - c.x, a.y - c.y);
        if (d >= NUC_R * 2 + 4) continue;
        const live = now < a.liveUntil ? a : now < c.liveUntil ? c : null;
        if (live) { this.clash(live, live === a ? c : a); break; }
        if (d < 0.01) continue;
        const nx = (c.x - a.x) / d;
        const ny = (c.y - a.y) / d;
        const rel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
        const push = (NUC_R * 2 + 4 - d) / 2;
        if (!a.bond) { a.x -= nx * push; a.y -= ny * push; }
        if (!c.bond) { c.x += nx * push; c.y += ny * push; }
        if (rel > 0) {
          if (!a.bond) { a.vx -= nx * rel; a.vy -= ny * rel; }
          if (!c.bond) { c.vx += nx * rel; c.vy += ny * rel; }
        }
      }
    }
    this.atoms = this.atoms.filter((a) => !a.dead);
  }

  private collapse(a: FreeAtom): void {
    if (a.dead) return;
    a.dead = true;
    if (a.bond) this.breakBond(a.bond, false);
    this.blast(a.owner, a.x, a.y, COLLAPSE_R, COLLAPSE_DMG, false);
  }

  private clash(live: FreeAtom, other: FreeAtom): void {
    live.dead = true;
    other.dead = true;
    if (live.bond) this.breakBond(live.bond, false);
    if (other.bond) this.breakBond(other.bond, false);
    this.blast(live.owner, (live.x + other.x) / 2, (live.y + other.y) / 2, CLASH_R, CLASH_DMG, true);
  }

  private breakBond(bond: Bond, snapped: boolean): void {
    const s = this.side(bond.owner);
    if (s.bond === bond) s.bond = null;
    const a = bond.atom;
    if (a.bond === bond) a.bond = null;
    if (!a.dead) {
      // Flung off along the swing.
      const sp = BOND_SPIN * bond.r;
      a.vx = -Math.sin(bond.ang) * sp;
      a.vy = Math.cos(bond.ang) * sp;
      a.born = this.now;
    }
    if (snapped) {
      this.fx.push({ kind: 'pop', owner: bond.owner, x: a.x, y: a.y, r: 22, born: this.now, ms: 320, seed: Math.random() * TAU, big: true });
      this.sfx(bond.owner, 'snap-back', a.x, 1.3, 0.5);
    }
  }

  private tickBond(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const bond = s.bond;
    if (!bond) return;
    const f = this.fighter(owner);
    const a = bond.atom;
    if (!this.alive(f) || a.dead) { this.breakBond(bond, false); return; }
    bond.ang += BOND_SPIN * dt;
    // Reeled in to the orbit over the first moments.
    bond.r += (BOND_R - bond.r) * Math.min(1, dt * 1000 / BOND_REEL_MS * 2.2);
    const p = this.clamp(f.x + Math.cos(bond.ang) * bond.r, f.y + Math.sin(bond.ang) * bond.r, NUC_R);
    a.vx = (p.x - a.x) / Math.max(dt, 1e-3);
    a.vy = (p.y - a.y) / Math.max(dt, 1e-3);
    a.x = p.x;
    a.y = p.y;
    // Smash.
    for (const e of this.targetsOf(owner)) {
      if (this.now < (bond.hits.get(e) ?? 0)) continue;
      if (Math.hypot(e.x - a.x, e.y - a.y) > this.bodyR(e) + NUC_R + 2) continue;
      bond.hits.set(e, this.now + BOND_HIT_GAP_MS);
      this.hurt(owner, e, BOND_SMASH_DMG, a.x, a.y);
      bond.hp -= BOND_SMASH_COST;
      this.fx.push({ kind: 'pop', owner, x: a.x, y: a.y, r: 20, born: this.now, ms: 280, seed: Math.random() * TAU, big: true });
      this.sfx(owner, 'hit-medium', e.x, 1.2, 0.5);
    }
    if (bond.hp <= 0) this.breakBond(bond, true);
  }

  private tickFlyers(): void {
    const now = this.now;
    for (const fl of this.flyers) {
      if (now - fl.t0 < fl.ms) continue;
      const s = this.side(fl.owner);
      const f = this.fighter(fl.owner);
      if (this.alive(f) && s.electrons.length < ORBIT_CAP && !s.intr) {
        s.electrons.push({ ring: s.electrons.length % 3, ph: Math.random() * TAU, born: now - ELECTRON_FLY_MS, fx: f.x, fy: f.y });
        this.sfx(fl.owner, 'cast-click', f.x, 1.6, 0.2);
      }
    }
    this.flyers = this.flyers.filter((fl) => now - fl.t0 < fl.ms);
  }

  // ── Intrusion ──────────────────────────────────────────────────────────────

  private hide(owner: Owner, intr: Intrusion): void {
    const f = this.fighter(owner);
    if (intr.hidden || !f) return;
    intr.hidden = true;
    intr.wasInvisible = f.forceInvisible;
    f.atomInside = true;
    f.forceInvisible = true;
    f.setAlpha(0);
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    if (body) { body.setVelocity(0, 0); body.enable = false; }
  }

  private unhide(owner: Owner, intr: Intrusion, place: boolean): void {
    const f = this.fighter(owner);
    if (!intr.hidden || !f) return;
    intr.hidden = false;
    f.atomInside = false;
    f.forceInvisible = intr.wasInvisible;
    if (!f.active) return;
    f.setAlpha(f.forceInvisible ? 0 : 1);
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    if (!body) return;
    body.enable = true;
    const v = intr.victim;
    if (place && this.owns(f) && v.active) {
      // Out the side facing where the leap came from.
      const ang = Math.atan2(intr.sy - v.y, intr.sx - v.x);
      const d = this.bodyR(v) + 26;
      const p = this.clamp(v.x + Math.cos(ang) * d, v.y + Math.sin(ang) * d, 24);
      body.reset(p.x, p.y);
    } else {
      body.reset(f.x, f.y);
    }
  }

  private tickIntrusion(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const intr = s.intr;
    if (!intr) return;
    const f = this.fighter(owner);
    const v = intr.victim;
    const now = this.now;
    if (!this.alive(f)) { this.endIntrusion(owner, false); return; }
    if (intr.phase === 'leap') {
      const k = Math.min(1, (now - intr.t0) / LEAP_MS);
      if (this.owns(f) && this.simulates(owner) && v.active) {
        const arc = Math.sin(k * Math.PI) * 30;
        (f.body as Phaser.Physics.Arcade.Body | null)?.reset(intr.sx + (v.x - intr.sx) * k, intr.sy + (v.y - intr.sy) * k - arc);
      }
      if (!this.alive(v)) { s.intr = null; return; }
      if (k >= 1) {
        this.hide(owner, intr);
        intr.phase = 'inside';
        intr.t0 = now;
        intr.until = now + INSIDE_MS;
        this.fx.push({ kind: 'pop', owner, x: v.x, y: v.y, r: 26, born: now, ms: 360, seed: 0, big: true });
        this.sfx(owner, 'bubble', v.x, 0.8, 0.55);
      }
      return;
    }
    if (!this.alive(v) || now >= intr.until) { this.endIntrusion(owner, true); return; }
    if (!this.simulates(owner)) return;
    this.tickInside(owner, intr, dt);
  }

  private endIntrusion(owner: Owner, burst: boolean): void {
    const s = this.side(owner);
    const intr = s.intr;
    if (!intr) return;
    s.intr = null;
    const v = intr.victim;
    if (burst && v.active) {
      if (intr.pending > 0) this.hurt(owner, v, intr.pending, v.x, v.y, true);
      this.fx.push({ kind: 'blast', owner, x: v.x, y: v.y, r: 40 + Math.min(60, intr.pending), born: this.now, ms: 600, seed: Math.random() * TAU, big: intr.pending > 0 });
      this.sfx(owner, intr.pending > 0 ? 'explosion-large' : 'teleport', v.x, 1.1, 0.55);
      if (intr.pending > 0) this.api.scene.cameras.main.shake(220, 0.006);
    }
    this.unhide(owner, intr, true);
    this.flare(owner);
  }

  /** The play inside a body: move, steal, throw. The owner's sim only. */
  private tickInside(owner: Owner, intr: Intrusion, dt: number): void {
    const now = this.now;
    const v = intr.victim;
    const me = intr.me;
    if (owner === 'player') {
      const { wKey, aKey, sKey, dKey } = this.api;
      let mx = (dKey.isDown ? 1 : 0) - (aKey.isDown ? 1 : 0);
      let my = (sKey.isDown ? 1 : 0) - (wKey.isDown ? 1 : 0);
      const m = Math.hypot(mx, my);
      if (m > 0) { mx /= m; my /= m; }
      me.vx = mx * ME_SPEED;
      me.vy = my * ME_SPEED;
      const p = this.api.pointer;
      const c = this.screenCentre();
      me.face = Math.atan2(p.worldY - c.y - me.y, p.worldX - c.x - me.x);
    } else {
      this.botInside(intr);
    }
    me.x += me.vx * dt;
    me.y += me.vy * dt;
    const md = Math.hypot(me.x, me.y);
    if (md > IR - ME_R) { me.x *= (IR - ME_R) / md; me.y *= (IR - ME_R) / md; }

    // The body's atoms drift about the cell.
    for (const a of intr.atoms) {
      if (a.dead) continue;
      for (let i = 0; i < a.electrons.length; i++) a.electrons[i] += dt * 3.6 * (1 + (i % 3) * 0.12);
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      const d = Math.hypot(a.x, a.y);
      if (d > IR - INNER_ORBIT) {
        const nx = a.x / d;
        const ny = a.y / d;
        const dot = a.vx * nx + a.vy * ny;
        if (dot > 0) { a.vx -= 2 * dot * nx; a.vy -= 2 * dot * ny; }
        a.x = nx * (IR - INNER_ORBIT);
        a.y = ny * (IR - INNER_ORBIT);
      }
      // Steal electrons by touching them.
      for (let i = a.electrons.length - 1; i >= 0; i--) {
        const p = orbitPoint(a.x, a.y, INNER_ORBIT, RING_TILTS[i % 3], a.electrons[i]);
        if (Math.hypot(p.x - me.x, p.y - me.y) > ME_R + 5) continue;
        a.electrons.splice(i, 1);
        intr.stash = Math.min(STASH_CAP, intr.stash + 1);
        this.hurt(owner, v, STEAL_E_DMG, v.x, v.y);
        this.sfx(owner, 'sparkle', v.x, 1.6, 0.3);
      }
      // A bare nucleus can be stolen whole.
      if (!a.electrons.length && Math.hypot(a.x - me.x, a.y - me.y) <= INNER_NUC_R + ME_R) {
        a.dead = true;
        intr.stash = Math.min(STASH_CAP, intr.stash + 1);
        this.hurt(owner, v, STEAL_ATOM_DMG, v.x, v.y);
        intr.fx.push({ x: a.x, y: a.y, born: now, big: false, seed: a.seed });
        this.sfx(owner, 'magnet-pull', v.x, 1.8, 0.4);
      }
    }
    // Thrown electrons blow atoms up, and the blast runs on through their neighbours.
    for (const sh of intr.shots) {
      sh.life -= dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      if (Math.hypot(sh.x, sh.y) > IR) { sh.life = 0; continue; }
      const hit = intr.atoms.find((a) => !a.dead && Math.hypot(a.x - sh.x, a.y - sh.y) <= INNER_NUC_R + 5);
      if (!hit) continue;
      sh.life = 0;
      const queue = [hit];
      hit.dead = true;
      while (queue.length) {
        const a = queue.shift()!;
        intr.pending += BLOW_PENDING;
        intr.fx.push({ x: a.x, y: a.y, born: now, big: true, seed: a.seed });
        for (const n of intr.atoms) {
          if (n.dead || Math.hypot(n.x - a.x, n.y - a.y) > CHAIN_R) continue;
          n.dead = true;
          queue.push(n);
        }
      }
      this.sfx(owner, 'explosion-small', v.x, 1.5, 0.45);
    }
    intr.shots = intr.shots.filter((sh) => sh.life > 0);
    intr.atoms = intr.atoms.filter((a) => !a.dead);
    intr.fx = intr.fx.filter((e) => now - e.born < 520);
    // More atoms drift in from the edge.
    if (intr.atoms.length < INNER_ATOMS && now >= intr.nextSpawnAt) {
      intr.nextSpawnAt = now + INNER_SPAWN_MS;
      const a = this.innerAtom(Math.floor(Math.random() * 9));
      const ang = Math.random() * TAU;
      a.x = Math.cos(ang) * (IR - INNER_ORBIT - 2);
      a.y = Math.sin(ang) * (IR - INNER_ORBIT - 2);
      a.vx = -Math.cos(ang + (Math.random() - 0.5)) * 45;
      a.vy = -Math.sin(ang + (Math.random() - 0.5)) * 45;
      intr.atoms.push(a);
    }
  }

  /** Throw a stashed electron inside the body, toward `ang`. */
  private innerThrow(intr: Intrusion, ang: number): void {
    if (intr.stash <= 0 || this.now < intr.nextThrowAt) return;
    intr.stash--;
    intr.nextThrowAt = this.now + THROW_GAP_MS;
    intr.shots.push({ x: intr.me.x, y: intr.me.y, vx: Math.cos(ang) * THROW_SPEED, vy: Math.sin(ang) * THROW_SPEED, life: THROW_LIFE });
  }

  /** The bot inside a body: chase electrons, steal bare atoms, blow up clumps. */
  private botInside(intr: Intrusion): void {
    const me = intr.me;
    const now = this.now;
    const slack = this.api.npcSlack;
    if (now >= intr.botThinkAt) {
      intr.botThinkAt = now + 250 + slack * 400;
      // Blow up the atom with the most neighbours, when it would chain or the stash is full.
      let best: InnerAtom | null = null;
      let bestN = -1;
      for (const a of intr.atoms) {
        const n = intr.atoms.filter((o) => o !== a && Math.hypot(o.x - a.x, o.y - a.y) <= CHAIN_R).length;
        if (n > bestN) { bestN = n; best = a; }
      }
      if (best && intr.stash > 0 && (bestN >= 1 || intr.stash >= 4)) {
        this.innerThrow(intr, Math.atan2(best.y - me.y, best.x - me.x) + (Math.random() - 0.5) * slack * 0.6);
      }
      // Head for the nearest electron, or a bare nucleus.
      let goal: Pt | null = null;
      let gd = Infinity;
      for (const a of intr.atoms) {
        if (!a.electrons.length) {
          const d = Math.hypot(a.x - me.x, a.y - me.y);
          if (d < gd) { gd = d; goal = { x: a.x, y: a.y }; }
          continue;
        }
        for (let i = 0; i < a.electrons.length; i++) {
          const p = orbitPoint(a.x, a.y, INNER_ORBIT, RING_TILTS[i % 3], a.electrons[i]);
          const d = Math.hypot(p.x - me.x, p.y - me.y);
          if (d < gd) { gd = d; goal = { x: a.x, y: a.y }; }
        }
      }
      intr.botGoal = goal;
    }
    const g = intr.botGoal;
    if (!g) { me.vx = me.vy = 0; return; }
    const d = Math.hypot(g.x - me.x, g.y - me.y);
    const sp = ME_SPEED * (1 - slack * 0.4);
    me.face = Math.atan2(g.y - me.y, g.x - me.x);
    me.vx = d > 3 ? Math.cos(me.face) * sp : 0;
    me.vy = d > 3 ? Math.sin(me.face) * sp : 0;
  }

  private screenCentre(): Pt { return { x: this.api.width / 2, y: this.api.height / 2 }; }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private shownAlpha(f: Fighter): number { return f.forceInvisible || f.atomInside ? 0 : f.alpha; }

  private draw(): void {
    const bg = this.backGfx!;
    const fg = this.fxGfx!;
    const tg = this.topGfx!;
    const ov = this.overlay!;
    bg.clear();
    fg.clear();
    tg.clear();
    ov.clear();
    const now = this.now;
    const t = this.t;

    // Orbiting electrons round each Atom.
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!this.alive(f) || !s.electrons.length) continue;
      const alpha = this.shownAlpha(f);
      if (alpha <= 0) continue;
      const col = this.col(owner);
      const r = this.orbitR(owner);
      const spin = t * 0.5;
      const rings = new Set(s.electrons.map((e) => e.ring));
      for (const ring of rings) drawRing(bg, f.x, f.y, r, RING_TILTS[ring] + spin, col(AT.ring), 0.22 * alpha);
      for (const e of s.electrons) {
        const p = orbitPoint(f.x, f.y, r, RING_TILTS[e.ring] + spin, e.ph);
        const k = Math.min(1, (now - e.born) / ELECTRON_FLY_MS);
        const x = e.fx + (p.x - e.fx) * k;
        const y = e.fy + (p.y - e.fy) * k;
        drawElectron(p.front ? fg : bg, x, y, 3.4, col(AT.electron), alpha * (p.front ? 1 : 0.7));
      }
    }

    // Bonds under the atoms.
    for (const owner of BOTH) {
      const bond = this.side(owner).bond;
      const f = this.fighter(owner);
      if (!bond || !this.alive(f)) continue;
      drawBond(bg, this.col(owner), f.x, f.y, bond.atom.x, bond.atom.y, bond.hp / BOND_HP, t, this.shownAlpha(f) || 0.6);
    }

    for (const a of this.atoms) {
      const life = a.bond ? 1 : Math.min(1, (ATOM_LIFE_MS - (now - a.born)) / 600);
      const live = now < a.liveUntil ? 1 : 0;
      drawAtom(fg, this.col(a.owner), a.x, a.y, NUC_R, ATOM_ORBIT, a.electrons, a.spin, Math.max(0.2, life), t, a.seed, live + (a.bond ? 0.5 : 0));
    }

    for (const fl of this.flyers) {
      const f = this.fighter(fl.owner);
      if (!f) continue;
      const k = Math.min(1, (now - fl.t0) / fl.ms);
      const e = k * k * (3 - 2 * k);
      // A curve that swings out to one side on the way home.
      const mx = (fl.sx + f.x) / 2 + (f.y - fl.sy) * 0.25;
      const my = (fl.sy + f.y) / 2 - (f.x - fl.sx) * 0.25;
      const x = (1 - e) * (1 - e) * fl.sx + 2 * (1 - e) * e * mx + e * e * f.x;
      const y = (1 - e) * (1 - e) * fl.sy + 2 * (1 - e) * e * my + e * e * f.y;
      drawFlyingElectron(tg, this.col(fl.owner), x, y, Math.atan2(f.y - y, f.x - x), 1);
    }

    for (const e of this.fx) {
      const k = Phaser.Math.Clamp((now - e.born) / e.ms, 0, 1);
      drawBlast(tg, this.col(e.owner), e.x, e.y, e.r, k, e.seed, e.big);
    }

    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!this.alive(f)) continue;
      // The fluorine atom and its cone.
      if (now < s.drainUntil) {
        const k = 1 - (s.drainUntil - now) / DRAIN_MS;
        drawFluorine(tg, f.x, f.y, s.drainAng, DRAIN_RANGE, DRAIN_HALF, k, t);
      }
      // Someone is inside this body: it glows and something small races about in it.
      const intr = s.intr;
      if (intr && intr.phase === 'inside' && intr.victim.active) {
        const v = intr.victim;
        const va = this.shownAlpha(v) || 0.5;
        const r = this.bodyR(v);
        const col = this.col(owner);
        tg.lineStyle(2.5, col(AT.cloud), (0.45 + Math.sin(t * 12) * 0.2) * va);
        tg.strokeCircle(v.x, v.y, r + 5);
        tg.fillStyle(col(AT.cloud), (0.12 + Math.min(0.3, intr.pending / 200)) * va);
        tg.fillCircle(v.x, v.y, r + 3);
        const ix = v.x + (intr.me.x / IR) * r * 0.85;
        const iy = v.y + (intr.me.y / IR) * r * 0.85;
        drawElectron(tg, ix, iy, 2.6, col(AT.electron), va);
        drawRing(tg, v.x, v.y, r + 9, t * 3, col(AT.ring), 0.5 * va);
      }
    }

    // The player is inside someone: show them the inside.
    const pi = this.sides.player.intr;
    if (pi && pi.phase === 'inside') this.drawInside(ov, pi);
  }

  private drawInside(g: Phaser.GameObjects.Graphics, intr: Intrusion): void {
    const now = this.now;
    const t = this.t;
    const W = this.api.width;
    const H = this.api.height;
    const c = this.screenCentre();
    const fadeIn = Math.min(1, (now - intr.t0) / 250);
    const fadeOut = Math.min(1, (intr.until - now) / 250);
    const fade = Math.max(0, Math.min(fadeIn, fadeOut));
    drawInterior(g, W, H, c.x, c.y, IR, intr.body, t, fade);
    const col = this.pcol;
    const lit = mix(intr.body, 0xffffff, 0.5);
    // The body's own atoms, in its own colour.
    for (const a of intr.atoms) {
      const age = Math.min(1, (now - a.born) / 300);
      drawAtom(g, (base) => (base === AT.electron ? lit : base === AT.cloud || base === AT.ring ? mix(intr.body, 0xffffff, 0.25) : base),
        c.x + a.x, c.y + a.y, INNER_NUC_R, INNER_ORBIT, a.electrons, 0, fade * age, t, a.seed, 0, mix(intr.body, 0xffffff, 0.15));
    }
    for (const sh of intr.shots) drawElectron(g, c.x + sh.x, c.y + sh.y, 3.6, col(AT.electron), fade, Math.atan2(sh.vy, sh.vx));
    for (const e of intr.fx) {
      const k = Math.min(1, (now - e.born) / 520);
      drawBlast(g, col, c.x + e.x, c.y + e.y, e.big ? CHAIN_R * 0.8 : 26, k, e.seed, e.big);
    }
    // You, tiny, with the stolen electrons circling.
    const me = intr.me;
    drawTinySelf(g, col, c.x + me.x, c.y + me.y, me.face, t, fade);
    for (let i = 0; i < intr.stash; i++) {
      const p = orbitPoint(c.x + me.x, c.y + me.y, 18, RING_TILTS[i % 3] + t * 0.5, t * 4 + (i / Math.max(1, intr.stash)) * TAU);
      drawElectron(g, p.x, p.y, 2.4, col(AT.electron), fade);
    }
    // The time left: a ring round the membrane that runs down; banked blast damage glows red in it.
    const left = Phaser.Math.Clamp((intr.until - now) / INSIDE_MS, 0, 1);
    g.lineStyle(4, col(AT.cloudLit), 0.8 * fade);
    g.beginPath();
    g.arc(c.x, c.y, IR + 16, -Math.PI / 2, -Math.PI / 2 + left * TAU);
    g.strokePath();
    if (intr.pending > 0) {
      g.lineStyle(3, AT.proton, (0.5 + Math.sin(t * 10) * 0.2) * fade);
      g.strokeCircle(c.x, c.y, IR + 24 + Math.min(18, intr.pending / 6));
      drawNucleus(g, c.x, c.y - IR - 40, 6 + Math.min(10, intr.pending / 10), fade, 1, t);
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
      const aav = this.atomAv(owner);
      if (aav) {
        aav.draining = this.now < s.drainUntil ? Math.min(1, (s.drainUntil - this.now) / 200) : 0;
        aav.leaping = s.intr?.phase === 'leap' ? Math.min(1, (this.now - s.intr.t0) / LEAP_MS) : 0;
      }
      av.setHold(this.now < s.drainUntil ? 'reach' : null, ang);
      av.update(delta, f.x, f.y, this.shownAlpha(f));
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isAtom('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const kb = this.api.scene.input.keyboard;
    if (kb && !this.keyUp) {
      this.keyUp = kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP);
      this.keyDown = kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN);
    }
    const s = this.side('player');
    const dt = Math.min(0.05, this.api.scene.game.loop.delta / 1000);
    if (this.keyUp?.isDown) s.sizeTarget = Math.min(SIZE_MAX, s.sizeTarget + SIZE_RATE * dt);
    if (this.keyDown?.isDown) s.sizeTarget = Math.max(SIZE_MIN, s.sizeTarget - SIZE_RATE * dt);

    if (s.intr) {
      // Inside: the click throws a stolen electron at the cursor.
      if (s.intr.phase === 'inside' && pointer.leftButtonDown()) this.innerThrow(s.intr, s.intr.me.face);
      return;
    }
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    if (pointer.leftButtonDown() && this.canClick('player')) p.castAbility(ATOM_ID.electron, ctx());
    if (just(eKey)) p.castAbility(ATOM_ID.chaos, ctx());
    if (just(rKey)) p.castAbility(ATOM_ID.fluorine, ctx());
    if (just(fKey) && this.bondPick('player')) p.castAbility(ATOM_ID.bond, ctx());
    if (just(qKey) && this.intrusionTarget('player', mouseX, mouseY)) p.castAbility(ATOM_ID.intrusion, ctx());
  }

  playerVelocity(): { vx: number; vy: number } | null {
    return this.sides.player.intr ? { vx: 0, vy: 0 } : null;
  }

  locksNpc(): boolean { return !!this.sides.npc.intr; }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === ATOM_ID.intrusion && s.intr?.phase === 'inside') return Math.max(0, s.intr.until - time) / INSIDE_MS;
    if (abilityId === ATOM_ID.bond && s.bond) return Math.max(0, s.bond.hp) / BOND_HP;
    if (abilityId === ATOM_ID.electron && s.electrons.length >= CLICK_CAP) return 1;
    return null;
  }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    for (const owner of BOTH) {
      const bond = this.side(owner).bond;
      if (!bond || owner === attacker) continue;
      if (Math.hypot(bond.atom.x - x, bond.atom.y - y) <= radius + NUC_R) {
        bond.hp -= damage;
        if (bond.hp <= 0) this.breakBond(bond, true);
      }
    }
  }

  /** Online pseudo-casts: `atm-sz:N`. Our `npc` side is the sender's Atom. */
  replayNet(id: string): boolean {
    if (!id.startsWith('atm-')) return false;
    const [head, ...rest] = id.split(':');
    if (head === 'atm-sz') this.setSizeTarget('npc', (Number(rest[0]) || 100) / 100);
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), each read owner-side and side-effect free:
  //   Size → electrons: big hits harder on a tight orbit, so the bot grows to brawl with a full
  //     orbit and shrinks when hurt or at range (`npcWantSize`).
  //   Subatomic Chaos → Subatomic Chaos: a live atom that meets another blows both in a bigger
  //     blast, so the bot fires E at an atom already sitting by the target (`npcClashAim`).
  //   Subatomic Chaos → Fluorine Drain: drain when the cone holds 2+ atoms with electrons, or
  //     one plus the target (`npcDrainAim`). Drained-bare enemy atoms blow for the bot.
  //   Subatomic Chaos → Bondsmith: bond an atom in reach when the target is near enough for the
  //     swing to smash them (`npcBondReady`).
  //   Electrons → close range: the orbit only hits what it passes, so with 3+ electrons the bot
  //     walks in to orbit distance.

  npcWantSize(self: Fighter, target: Fighter): number {
    const hp = self.hp / Math.max(1, self.maxHp);
    const d = Math.hypot(target.x - self.x, target.y - self.y);
    if (hp < 0.35 || d > 320) return 0.6;
    if (this.electronCount('npc') >= 4 && d < 160) return 1.4;
    return 1;
  }

  /** An atom already sitting by the target, in E's reach: a clash there. */
  npcClashAim(self: Fighter, target: Fighter): Pt | null {
    let best: Pt | null = null;
    let bd = 120;
    for (const a of this.atoms) {
      if (a.dead || a.bond || a.bareAt) continue;
      const dt = Math.hypot(a.x - target.x, a.y - target.y);
      if (dt >= bd || Math.hypot(a.x - self.x, a.y - self.y) > 460) continue;
      bd = dt;
      best = { x: a.x, y: a.y };
    }
    return best;
  }

  /** Where to point the drain: the aim covering the most atoms with electrons (+1 for the target). */
  npcDrainAim(self: Fighter, target: Fighter): { x: number; y: number; score: number } | null {
    const aims: Pt[] = [{ x: target.x, y: target.y }];
    for (const a of this.atoms) if (!a.dead && a.electrons.length) aims.push({ x: a.x, y: a.y });
    let best: { x: number; y: number; score: number } | null = null;
    for (const aim of aims) {
      const ang = Math.atan2(aim.y - self.y, aim.x - self.x);
      const inCone = (x: number, y: number): boolean => {
        const d = Math.hypot(x - self.x, y - self.y);
        return d <= DRAIN_RANGE && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - self.y, x - self.x) - ang)) <= DRAIN_HALF;
      };
      let score = 0;
      for (const a of this.atoms) if (!a.dead && a.electrons.length && inCone(a.x, a.y)) score++;
      if (inCone(target.x, target.y)) score++;
      if (!best || score > best.score) best = { x: aim.x, y: aim.y, score };
    }
    return best;
  }

  npcBondReady(self: Fighter, target: Fighter): boolean {
    const a = this.bondPick('npc');
    if (!a || a.electrons.length < 2) return false;
    return Math.hypot(target.x - self.x, target.y - self.y) < BOND_R + 140;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const self = b.self;
    const tgt = b.target;
    if (this.intruding('npc')) return null;
    this.setSizeTarget('npc', this.npcWantSize(self, tgt));
    const ready = (id: string): boolean => self.getCooldownRatio(id) >= 1;

    if (!b.skipSpecials) {
      if (ready(ATOM_ID.intrusion) && b.dist < INTRUDE_RANGE * 0.85 && tgt.hp > 20 && this.intrusionTarget('npc', tgt.x, tgt.y)) {
        const c = cast(ATOM_ID.intrusion, tgt.x, tgt.y);
        if (c) return c;
      }
      if (ready(ATOM_ID.bond) && !this.side('npc').bond && this.npcBondReady(self, tgt)) {
        const c = cast(ATOM_ID.bond);
        if (c) return c;
      }
      if (ready(ATOM_ID.fluorine)) {
        const aim = this.npcDrainAim(self, tgt);
        if (aim && (aim.score >= 2 || (aim.score >= 1 && this.electronCount('npc') < 3))) {
          const c = cast(ATOM_ID.fluorine, aim.x, aim.y);
          if (c) return c;
        }
      }
      if (ready(ATOM_ID.chaos)) {
        const clash = this.npcClashAim(self, tgt);
        if (clash) {
          const c = cast(ATOM_ID.chaos, clash.x, clash.y);
          if (c) return c;
        }
        const mine = this.atoms.filter((a) => !a.dead && a.owner === 'npc').length;
        if (mine < 3 && b.dist < 440) {
          const c = cast(ATOM_ID.chaos);
          if (c) return c;
        }
      }
    }

    if (this.canClick('npc')) {
      const c = cast(ATOM_ID.electron);
      if (c) return c;
    }

    // With a full-ish orbit, walk in until the electrons sweep through them; otherwise keep a gap.
    const orbit = this.orbitR('npc');
    if (this.electronCount('npc') >= 3) b.moveToward(tgt.x, tgt.y, Math.max(20, orbit - this.bodyR(tgt) * 0.5));
    else if (b.dist > 300) b.moveToward(tgt.x, tgt.y, 260);
    else if (b.dist < 150) {
      const a = Math.atan2(self.y - tgt.y, self.x - tgt.x);
      b.moveToward(self.x + Math.cos(a) * 120, self.y + Math.sin(a) * 120, 10);
    }
    return null;
  }
}

