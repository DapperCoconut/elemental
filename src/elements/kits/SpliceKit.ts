import Phaser from 'phaser';
import { splashOf, type Fighter } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { FONT_DISPLAY } from '../../ui/Theme';
import {
  SP, Pt, drawGroundCut, drawGuide, drawPit, drawRing, drawRock, drawSlash, drawSplit, drawStitches, drawStormEdge, drawZone,
} from './SpliceVisuals';

/**
 * Splice (element id `quantum`) — the kit for Splice's own five abilities and its passive.
 *
 * The loadout half of Splice (five other elements' abilities, routed per key) is `QuantumKit`.
 * This kit is registered, and the arena carries `quantum` in the player's loadout set for the
 * whole fight, so its zone, passive, storm and lifted rocks keep running while the keys are
 * flipped to the loadout.
 *
 * - Passive, Split: once every 8s, the first enemy shot that would hit you finds you cut in half
 *   around it; for a moment every shot passes through (`blocksProjectile`).
 * - Click, Splice: drag and release to cut along the line. True damage. In your zone the cut runs
 *   across the whole zone along that line and hits 1.5× harder.
 * - E, Domination Zone: a big green circle at the mouse; recasting moves it. Inside it you deal
 *   20% more (`Fighter.spliceOutgoingMult`), move 10% faster, and a dodge with the mouse inside
 *   it is a teleport to the mouse (`dodgeTeleport`).
 * - R, Area Divide: up to four drag-cuts in 7s. If they close a shape (3 or 4 sides) it is lifted;
 *   click it, then click where to drop it — an AoE scaled by its size. Cuts left over stay on the
 *   floor and hurt foes who cross them. In the zone cuts are much longer and a lifted piece whose
 *   middle is in the zone tears up every enemy summon on it (`purgeSummons`), each one adding damage.
 * - F, Graft: a cut at the mouse; enemy summons inside change sides and your own are grafted
 *   (`SummonGraft`). Standing in your zone it takes the whole zone.
 * - Q, Death by a Million Cuts: 5s of slashes around you (slow, dodge teleports), or across the
 *   whole zone if cast inside it.
 *
 * Online: casts are decided on the caster's machine; the peer draws them from `spl-*` relays.
 * Graft and the rock's summon pickup are applied on both machines.
 */

export const SPLICE_ELEMENT_ID = 'quantum';
export const SPLICE_ID = {
  slash: 'splice-slash',
  zone: 'splice-domination',
  divide: 'splice-divide',
  graft: 'splice-graft',
  cuts: 'splice-cuts',
};

// ── Passive: Split ───────────────────────────────────────────────────────────
const SPLIT_CD = 8000;
const SPLIT_MS = 380;

// ── Domination Zone (E) ──────────────────────────────────────────────────────
const ZONE_R = 190;
const ZONE_DMG_MULT = 1.2;
const ZONE_SPEED = 1.1;

// ── Splice (Click) ───────────────────────────────────────────────────────────
const SLASH_LEN = 240;
const SLASH_REACH = 340;
const SLASH_DMG = 20;
const SLASH_ZONE_MULT = 1.5;
const SLASH_W = 12;
const SLASH_FX_MS = 320;
const TAP_DRAG = 18;

// ── Area Divide (R) ──────────────────────────────────────────────────────────
const DIV_WINDOW = 7000;
const DIV_CUTS = 4;
const CUT_LEN = 240;
const CUT_LEN_ZONE = 460;
const CUT_MIN = 40;
const LINE_MS = 6000;
const LINE_DMG = 7;
const LINE_HIT_MS = 600;
const LINE_W = 10;
const ROCK_MIN_AREA = 1800;
const ROCK_LIFT_MS = 450;
const ROCK_HOVER_MS = 8000;
const ROCK_FALL_MS = 380;
const ROCK_RAISE = 70;
const ROCK_BASE = 22;
const ROCK_PER_R = 0.28;
const ROCK_PER_OBJ = 10;
const ROCK_MAX = 95;
const ROCK_R_MIN = 55;
const ROCK_R_MAX = 180;
const BOT_ROCK_SIDE = 150;
const BOT_ROCK_HOLD_MS = 700;

// ── Graft (F) ────────────────────────────────────────────────────────────────
const GRAFT_R = 95;
const GRAFT_LEN = 150;
const GRAFT_DMG = 10;
const STITCH_MS = 700;

// ── Death by a Million Cuts (Q) ──────────────────────────────────────────────
const CUTS_MS = 5000;
const CUTS_R = 150;
const CUTS_TICK = 200;
const CUTS_DPS = 40;
const CUTS_SPEED = 0.35;
const CUTS_SLASH_EVERY = 55;
const CUTS_TP = 320;

// Focuses
/** Dominion: a bigger zone, and the one it leaves behind caves in. Poor outside it. */
const DOMINION_ZONE_R = 240;
const DOMINION_CAVE_DMG = 25;
const DOMINION_SLASH_DMG = 14;
const DOMINION_CUTS_R = 110;
/** Quarry: heavier slabs that split the floor where they land. */
const QUARRY_ROCK_MULT = 1.3;
const QUARRY_ROCK_MAX = 120;
const QUARRY_CRACKS = 3;
const QUARRY_SLASH_DMG = 14;
const QUARRY_GRAFT_R = 60;
/** Blender: a storm you can run with, that every landed cut keeps going. */
const BLENDER_SPEED = 0.8;
const BLENDER_FEED_MS = 500;
const BLENDER_MAX_MS = 9000;
const BLENDER_ROCK_MULT = 0.7;
const BLENDER_SPLIT_CD = 14000;

const BOTH: Owner[] = ['player', 'npc'];

interface Seg { ax: number; ay: number; bx: number; by: number }
interface Fx { kind: 'slash' | 'ring' | 'stitch' | 'split'; x: number; y: number; bx: number; by: number; born: number; ms: number; col: number; w: number; flag: boolean; who?: Owner }
interface GroundLine extends Seg { owner: Owner; born: number; seed: number; hitAt: Map<Fighter, number> }
interface Rock {
  owner: Owner;
  poly: Pt[];
  cx: number; cy: number;
  r: number;
  bonus: number;
  state: 'lift' | 'hover' | 'held' | 'fall';
  t0: number;
  /** Ground offset of the slab from where it was cut (it follows the cursor while held). */
  ox: number; oy: number;
  fromX: number; fromY: number;
  tx: number; ty: number;
  seed: number;
  autoDropAt: number;
}
interface Pit { owner: Owner; poly: Pt[]; born: number }

interface Side {
  zone: Pt | null;
  zoneBorn: number;
  splitReadyAt: number;
  splitUntil: number;
  dividingUntil: number;
  cuts: Seg[];
  stormBorn: number;
  stormUntil: number;
  stormZone: Pt | null;
  stormTickAt: number;
  stormSlashAt: number;
  pendingStart: Pt | null;
  inZone: boolean;
}
const makeSide = (): Side => ({
  zone: null, zoneBorn: 0, splitReadyAt: 0, splitUntil: 0, dividingUntil: 0, cuts: [],
  stormBorn: 0, stormUntil: 0, stormZone: null, stormTickAt: 0, stormSlashAt: 0, pendingStart: null, inZone: false,
});

export interface SpliceExtras {
  /** The player picked Splice (has a loadout), whichever set of keys is live. */
  playerIsSplice(): boolean;
  /** The npc picked Splice (a bot or an online opponent), whichever element it is wearing. */
  npcIsSplice(): boolean;
  /** True while the player's keys cast Splice's own five (right click flips it). */
  spliceMode(): boolean;
  /** The tray's two rows of half-cards, for the mode overlay. */
  trayRows(): { splice: Phaser.Geom.Rectangle[]; loadout: Phaser.Geom.Rectangle[] } | null;
  purgeSummons(x: number, y: number, r: number, except: Owner): number;
  graftSummons(x: number, y: number, r: number, caster: Owner, report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number;
}

export class SpliceKit implements KitModule {
  readonly id = SPLICE_ELEMENT_ID;
  private api: KitArenaApi & SpliceExtras;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private lines: GroundLine[] = [];
  private rocks: Rock[] = [];
  private pits: Pit[] = [];
  private fx: Fx[] = [];

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private fxGfx: Phaser.GameObjects.Graphics | null = null;
  private trayGfx: Phaser.GameObjects.Graphics | null = null;
  private trayText: Phaser.GameObjects.Text | null = null;

  /** Player drag state: where the left button went down, and whether it was down last frame. */
  private dragFrom: Pt | null = null;
  private ptrWas = false;
  /** The player's rock-handling press was consumed this frame (so it is not also a slash). */
  private seed = 1;

  constructor(api: KitArenaApi & SpliceExtras) {
    this.api = api;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private col(owner: Owner, base: number = SP.green): number { return this.api.color(owner, base); }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  /** A duel opponent sees the field mirrored. */
  private mx(x: number): number { return this.api.isInvasion ? x : this.api.width - x; }

  private focus(owner: Owner, name: 'dominion' | 'quarry' | 'blender'): boolean {
    return this.api.hasFocus(owner, `quantum-${name}`);
  }
  private zoneR(owner: Owner): number { return this.focus(owner, 'dominion') ? DOMINION_ZONE_R : ZONE_R; }
  private cutsR(owner: Owner): number { return this.focus(owner, 'dominion') ? DOMINION_CUTS_R : CUTS_R; }
  private graftR(owner: Owner): number { return this.focus(owner, 'quarry') ? QUARRY_GRAFT_R : GRAFT_R; }
  private splitCd(owner: Owner): number { return this.focus(owner, 'blender') ? BLENDER_SPLIT_CD : SPLIT_CD; }
  private slashDmg(owner: Owner, inZone: boolean): number {
    if (this.focus(owner, 'quarry')) return QUARRY_SLASH_DMG;
    return !inZone && this.focus(owner, 'dominion') ? DOMINION_SLASH_DMG : SLASH_DMG;
  }
  private rockDmg(rock: Rock): number {
    const raw = ROCK_BASE + rock.r * ROCK_PER_R + rock.bonus;
    if (this.focus(rock.owner, 'quarry')) return Math.min(QUARRY_ROCK_MAX, raw * QUARRY_ROCK_MULT);
    return Math.min(ROCK_MAX, raw) * (this.focus(rock.owner, 'blender') ? BLENDER_ROCK_MULT : 1);
  }

  /** Whether that side picked Splice at all. */
  private isSplice(owner: Owner): boolean {
    return owner === 'player' ? this.api.playerIsSplice() : this.api.npcIsSplice();
  }

  /** Whether this sim decides what this side's casts do (an online opponent is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private send(id: string): void { if (this.online) this.api.broadcast(id); }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private clamp(x: number, y: number, pad = 12): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private segDist(px: number, py: number, s: Seg): number {
    const ex = s.bx - s.ax;
    const ey = s.by - s.ay;
    const len2 = ex * ex + ey * ey;
    const u = len2 > 0 ? Phaser.Math.Clamp(((px - s.ax) * ex + (py - s.ay) * ey) / len2, 0, 1) : 0;
    return Math.hypot(px - (s.ax + ex * u), py - (s.ay + ey * u));
  }

  private hurt(owner: Owner, f: Fighter, dmg: number, x: number, y: number, trueDamage = false, dot = false): void {
    if (!this.simulates(owner) || !this.alive(f) || dmg <= 0) return;
    f.takeDamage(Math.max(1, Math.round(dmg)), { source: this.fighter(owner), sourceX: x, sourceY: y, trueDamage: trueDamage || undefined, dot });
  }

  private addFx(kind: Fx['kind'], x: number, y: number, bx: number, by: number, ms: number, col: number, w = 10, flag = false): void {
    this.fx.push({ kind, x, y, bx, by, born: this.now, ms, col, w, flag });
  }

  /** Whether (x, y) is inside `owner`'s domination zone. */
  inZone(owner: Owner, x: number, y: number): boolean {
    const z = this.side(owner).zone;
    return !!z && Math.hypot(x - z.x, y - z.y) <= this.zoneR(owner);
  }

  /** Whether `owner` is standing in their own zone (cached each frame). */
  casterInZone(owner: Owner): boolean {
    return this.side(owner).inZone;
  }

  private storming(owner: Owner): boolean { return this.now < this.side(owner).stormUntil; }

  /**
   * Where the infinite line through a→b crosses the zone circle, or null if it misses. Used to
   * stretch a cut across the whole zone.
   */
  private chord(z: Pt, zoneR: number, a: Pt, b: Pt): Seg | null {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 1) return null;
    const ux = (b.x - a.x) / len;
    const uy = (b.y - a.y) / len;
    const fx = a.x - z.x;
    const fy = a.y - z.y;
    const bq = fx * ux + fy * uy;
    const c = fx * fx + fy * fy - zoneR * zoneR;
    const disc = bq * bq - c;
    if (disc <= 0) return null;
    const s = Math.sqrt(disc);
    const u1 = -bq - s;
    const u2 = -bq + s;
    return { ax: a.x + ux * u1, ay: a.y + uy * u1, bx: a.x + ux * u2, by: a.y + uy * u2 };
  }

  // ── Click: Splice ──────────────────────────────────────────────────────────

  /**
   * Click. The player's cut runs from where the drag began (`pendingStart`, set by
   * `handleInput`) to the release point; a bot (or a tap) cuts from the caster through the target.
   */
  doSlash(owner: Owner, tx: number, ty: number): void {
    if (!this.simulates(owner)) return;
    const f = this.fighter(owner);
    const s = this.side(owner);
    let a = s.pendingStart;
    s.pendingStart = null;
    let b: Pt;
    if (!a) {
      const ang = Math.atan2(ty - f.y, tx - f.x);
      a = { x: f.x + Math.cos(ang) * 22, y: f.y + Math.sin(ang) * 22 };
      const reach = Math.min(SLASH_LEN, Math.hypot(tx - a.x, ty - a.y) + 70);
      b = { x: a.x + Math.cos(ang) * reach, y: a.y + Math.sin(ang) * reach };
    } else {
      const d = Math.hypot(tx - a.x, ty - a.y);
      const k = d > SLASH_LEN ? SLASH_LEN / d : 1;
      b = { x: a.x + (tx - a.x) * k, y: a.y + (ty - a.y) * k };
    }
    let seg: Seg = { ax: a.x, ay: a.y, bx: b.x, by: b.y };
    let big = false;
    const zone = this.side(owner).zone;
    if (zone && s.inZone) {
      const ch = this.chord(zone, this.zoneR(owner), a, b);
      if (ch) { seg = ch; big = true; }
    }
    const dmg = this.slashDmg(owner, s.inZone) * (big ? SLASH_ZONE_MULT : 1);
    this.resolveSlash(owner, seg, dmg, big);
    this.send(`spl-sl:${Math.round(seg.ax)}:${Math.round(seg.ay)}:${Math.round(seg.bx)}:${Math.round(seg.by)}:${big ? 1 : 0}`);
  }

  private resolveSlash(owner: Owner, seg: Seg, dmg: number, big: boolean): void {
    let landed = false;
    for (const e of this.targetsOf(owner)) {
      if (this.segDist(e.x, e.y, seg) > this.bodyR(e) + SLASH_W) continue;
      this.hurt(owner, e, dmg, e.x, e.y, true);
      landed = true;
    }
    // Blender: a cut that lands keeps the storm turning.
    const s = this.side(owner);
    if (landed && this.storming(owner) && this.focus(owner, 'blender')) {
      s.stormUntil = Math.max(s.stormUntil, Math.min(s.stormBorn + BLENDER_MAX_MS, s.stormUntil + BLENDER_FEED_MS));
      if (owner === 'player') this.send(`spl-qx:${Math.round(s.stormUntil - this.now)}`);
    }
    this.addFx('slash', seg.ax, seg.ay, seg.bx, seg.by, SLASH_FX_MS, this.col(owner), big ? 16 : 11);
    this.sfx(owner, 'space-slash', (seg.ax + seg.bx) / 2, big ? 0.95 : 1.25, 0.5);
  }

  // ── E: Domination Zone ─────────────────────────────────────────────────────

  doZone(owner: Owner, tx: number, ty: number): void {
    if (!this.simulates(owner)) return;
    const p = this.clamp(tx, ty, 30);
    this.setZone(owner, p.x, p.y);
    this.send(`spl-z:${Math.round(p.x)}:${Math.round(p.y)}`);
  }

  private setZone(owner: Owner, x: number, y: number): void {
    const s = this.side(owner);
    const old = s.zone;
    const R = this.zoneR(owner);
    if (old) this.addFx('ring', old.x, old.y, 0, 0, 380, this.col(owner), R);
    // Dominion: the ground it leaves caves in on whoever is still there.
    if (old && this.focus(owner, 'dominion')) {
      for (const e of this.targetsOf(owner)) if (this.inZone(owner, e.x, e.y)) this.hurt(owner, e, DOMINION_CAVE_DMG, old.x, old.y);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI;
        this.addFx('slash', old.x - Math.cos(a) * R, old.y - Math.sin(a) * R, old.x + Math.cos(a) * R, old.y + Math.sin(a) * R, 340, this.col(owner), 10);
      }
      this.sfx(owner, 'stone-slam', old.x, 1.1, 0.6);
    }
    s.zone = { x, y };
    s.zoneBorn = this.now;
    this.addFx('ring', x, y, 0, 0, 520, this.col(owner), R * 1.1);
    this.sfx(owner, 'portal', x, 0.8, 0.55);
  }

  // ── R: Area Divide ─────────────────────────────────────────────────────────

  doDivide(owner: Owner, tx: number, ty: number): void {
    if (!this.simulates(owner)) return;
    const s = this.side(owner);
    if (owner === 'player') {
      s.dividingUntil = this.now + DIV_WINDOW;
      s.cuts = [];
      this.sfx(owner, 'slash', this.api.player.x, 0.7, 0.4);
      return;
    }
    // A bot draws its four cuts round the target in one go, then drops the piece on them.
    const side = (this.casterInZone(owner) && this.inZone(owner, tx, ty) ? 1.6 : 1) * BOT_ROCK_SIDE;
    const rot = Math.random() * Math.PI;
    const h = side / 2;
    const ext = 26;
    const corners = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([u, v]) => ({
      x: tx + Math.cos(rot) * u - Math.sin(rot) * v,
      y: ty + Math.sin(rot) * u + Math.cos(rot) * v,
    }));
    s.cuts = [];
    for (let i = 0; i < 4; i++) {
      const c0 = corners[i];
      const c1 = corners[(i + 1) % 4];
      const len = Math.hypot(c1.x - c0.x, c1.y - c0.y);
      const ux = (c1.x - c0.x) / len;
      const uy = (c1.y - c0.y) / len;
      s.cuts.push({ ax: c0.x - ux * ext, ay: c0.y - uy * ext, bx: c1.x + ux * ext, by: c1.y + uy * ext });
    }
    for (const c of s.cuts) this.addFx('slash', c.ax, c.ay, c.bx, c.by, SLASH_FX_MS, this.col(owner), 9);
    this.resolveDivide(owner);
    const rock = this.rocks.find((r) => r.owner === owner && r.state !== 'fall');
    if (rock) rock.autoDropAt = this.now + ROCK_LIFT_MS + BOT_ROCK_HOLD_MS;
  }

  /** One player cut while dividing. Length is capped by where it starts (zone or not). */
  private addCut(owner: Owner, a: Pt, b: Pt): void {
    const s = this.side(owner);
    const max = this.inZone(owner, a.x, a.y) ? CUT_LEN_ZONE : CUT_LEN;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d < CUT_MIN) return;
    const k = d > max ? max / d : 1;
    const cut = { ax: a.x, ay: a.y, bx: a.x + (b.x - a.x) * k, by: a.y + (b.y - a.y) * k };
    s.cuts.push(cut);
    this.addFx('slash', cut.ax, cut.ay, cut.bx, cut.by, SLASH_FX_MS, this.col(owner), 9);
    this.sfx(owner, 'slash', (cut.ax + cut.bx) / 2, 1.1, 0.45);
    if (owner === 'player') this.send(`spl-ct:${Math.round(cut.ax)}:${Math.round(cut.ay)}:${Math.round(cut.bx)}:${Math.round(cut.by)}`);
    if (s.cuts.length >= DIV_CUTS) this.resolveDivide(owner);
  }

  /** The cuts are in: lift the biggest closed shape they make, leave the rest on the floor. */
  private resolveDivide(owner: Owner): void {
    const s = this.side(owner);
    const cuts = s.cuts;
    s.cuts = [];
    s.dividingUntil = 0;
    if (!cuts.length) return;
    if (owner === 'player') this.send('spl-dv');
    const shape = findShape(cuts);
    const used = shape ? shape.used : new Set<number>();
    cuts.forEach((c, i) => {
      if (used.has(i)) return;
      this.lines.push({ ...c, owner, born: this.now, seed: Math.random() * 100, hitAt: new Map() });
    });
    if (!shape) return;
    const poly = shape.poly;
    const cx = poly.reduce((t, p) => t + p.x, 0) / poly.length;
    const cy = poly.reduce((t, p) => t + p.y, 0) / poly.length;
    const r = Math.sqrt(shape.area / Math.PI);
    let bonus = 0;
    // In the zone the slab tears up whatever enemy summons stood on it.
    if (this.inZone(owner, cx, cy) && this.simulates(owner)) {
      const n = this.api.purgeSummons(cx, cy, r, owner);
      bonus = n * ROCK_PER_OBJ;
      if (owner === 'player') this.send(`spl-pk:${Math.round(cx)}:${Math.round(cy)}:${Math.round(r)}`);
    }
    this.pits.push({ owner, poly, born: this.now });
    this.rocks.push({
      owner, poly, cx, cy, r, bonus, state: 'lift', t0: this.now, ox: 0, oy: 0, fromX: 0, fromY: 0, tx: cx, ty: cy,
      seed: this.seed++, autoDropAt: 0,
    });
    this.sfx(owner, 'stone-rise', cx, 1, 0.7);
    this.api.scene.cameras.main.shake(140, 0.002);
  }

  /** Start a rock's fall onto (x, y). */
  private dropRock(rock: Rock, x: number, y: number): void {
    rock.fromX = rock.ox;
    rock.fromY = rock.oy;
    const p = this.clamp(x, y, 20);
    rock.tx = p.x;
    rock.ty = p.y;
    rock.state = 'fall';
    rock.t0 = this.now;
    if (rock.owner === 'player') this.send(`spl-dp:${Math.round(p.x)}:${Math.round(p.y)}`);
  }

  private impactRock(rock: Rock): void {
    const r = splashOf(this.fighter(rock.owner), Phaser.Math.Clamp(rock.r, ROCK_R_MIN, ROCK_R_MAX));
    const dmg = this.rockDmg(rock);
    if (this.simulates(rock.owner)) {
      for (const e of this.targetsOf(rock.owner)) {
        if (Math.hypot(e.x - rock.tx, e.y - rock.ty) <= r + this.bodyR(e) * 0.5) this.hurt(rock.owner, e, dmg, rock.tx, rock.ty);
      }
      this.api.notifyAoe(rock.tx, rock.ty, r, rock.owner, dmg);
    }
    if (this.focus(rock.owner, 'quarry')) {
      // One shared hit clock: standing where the cracks cross is no worse than standing on one.
      const hitAt = new Map<Fighter, number>();
      const L = r * 1.4;
      for (let i = 0; i < QUARRY_CRACKS; i++) {
        const a = 0.4 + (i / QUARRY_CRACKS) * Math.PI;
        const p = this.clamp(rock.tx - Math.cos(a) * L, rock.ty - Math.sin(a) * L, 6);
        const q = this.clamp(rock.tx + Math.cos(a) * L, rock.ty + Math.sin(a) * L, 6);
        this.lines.push({ ax: p.x, ay: p.y, bx: q.x, by: q.y, owner: rock.owner, born: this.now, seed: i * 31, hitAt });
      }
    }
    this.addFx('ring', rock.tx, rock.ty, 0, 0, 520, SP.rockLit, r * 1.2, true);
    this.addFx('ring', rock.tx, rock.ty, 0, 0, 380, this.col(rock.owner), r * 0.8);
    this.sfx(rock.owner, 'stone-slam', rock.tx, 0.85, 0.8);
    this.api.scene.cameras.main.shake(220, 0.006);
  }

  /** Where a rock's slab is drawn right now: its footprint offset and how high it floats. */
  private rockPose(rock: Rock): { ox: number; oy: number; raise: number } {
    const k = Math.min(1, (this.now - rock.t0) / (rock.state === 'fall' ? ROCK_FALL_MS : ROCK_LIFT_MS));
    if (rock.state === 'lift') return { ox: 0, oy: 0, raise: ROCK_RAISE * Phaser.Math.Easing.Back.Out(k) };
    if (rock.state === 'fall') {
      const ex = rock.tx - rock.cx;
      const ey = rock.ty - rock.cy;
      const e = Phaser.Math.Easing.Quadratic.In(k);
      return { ox: rock.fromX + (ex - rock.fromX) * k, oy: rock.fromY + (ey - rock.fromY) * k, raise: ROCK_RAISE * (1 - e) };
    }
    const bob = Math.sin(this.now / 300 + rock.seed) * 3;
    return { ox: rock.ox, oy: rock.oy, raise: ROCK_RAISE + bob };
  }

  // ── F: Graft ───────────────────────────────────────────────────────────────

  doGraft(owner: Owner, tx: number, ty: number): void {
    if (!this.simulates(owner)) return;
    const f = this.fighter(owner);
    const s = this.side(owner);
    const whole = !!s.zone && s.inZone;
    const c = whole && s.zone ? s.zone : this.clamp(tx, ty, 10);
    const r = whole ? this.zoneR(owner) : this.graftR(owner);
    // The cut itself: across the mouse, square to the caster's aim — or the zone's whole diameter.
    const ang = Math.atan2(ty - f.y, tx - f.x) + Math.PI / 2;
    const half = whole ? r : GRAFT_LEN / 2;
    const seg: Seg = {
      ax: c.x - Math.cos(ang) * half, ay: c.y - Math.sin(ang) * half,
      bx: c.x + Math.cos(ang) * half, by: c.y + Math.sin(ang) * half,
    };
    for (const e of this.targetsOf(owner)) {
      if (this.segDist(e.x, e.y, seg) <= this.bodyR(e) + SLASH_W) this.hurt(owner, e, GRAFT_DMG, e.x, e.y, true);
    }
    this.applyGraft(owner, c.x, c.y, r, seg, whole);
    this.send(`spl-gf:${Math.round(c.x)}:${Math.round(c.y)}:${r}:${Math.round(seg.ax)}:${Math.round(seg.ay)}:${Math.round(seg.bx)}:${Math.round(seg.by)}:${whole ? 1 : 0}`);
  }

  private applyGraft(owner: Owner, x: number, y: number, r: number, seg: Seg, whole: boolean): void {
    const col = this.col(owner);
    this.addFx('slash', seg.ax, seg.ay, seg.bx, seg.by, SLASH_FX_MS + 120, col, whole ? 16 : 12);
    this.addFx('ring', x, y, 0, 0, 460, col, r);
    this.api.graftSummons(x, y, r, owner, (px, py, converted) => {
      this.addFx('stitch', px, py, 0, 0, STITCH_MS, col, 0, converted);
    });
    this.sfx(owner, 'stab', x, 0.9, 0.6);
  }

  // ── Q: Death by a Million Cuts ─────────────────────────────────────────────

  doCuts(owner: Owner): void {
    if (!this.simulates(owner)) return;
    this.startStorm(owner, this.casterInZone(owner));
    this.send(`spl-q:${this.casterInZone(owner) ? 1 : 0}`);
  }

  private startStorm(owner: Owner, inZone: boolean): void {
    const s = this.side(owner);
    s.stormBorn = this.now;
    s.stormUntil = this.now + CUTS_MS;
    s.stormZone = inZone && s.zone ? { ...s.zone } : null;
    s.stormTickAt = this.now;
    s.stormSlashAt = this.now;
    this.sfx(owner, 'space-slash', this.fighter(owner).x, 0.7, 0.8);
  }

  /** The storm's circle right now: the zone it was cast in, or the caster. */
  private stormCircle(owner: Owner): { x: number; y: number; r: number } | null {
    if (!this.storming(owner)) return null;
    const s = this.side(owner);
    if (s.stormZone) return { x: s.stormZone.x, y: s.stormZone.y, r: this.zoneR(owner) };
    const f = this.fighter(owner);
    return this.alive(f) ? { x: f.x, y: f.y, r: this.cutsR(owner) } : null;
  }

  // ── Passive: Split ─────────────────────────────────────────────────────────

  /** A shot is touching a body: a Splice with the passive ready (or mid-split) is not there. */
  blocksProjectile(proj: Projectile): boolean {
    const owner: Owner = proj.isFromPlayer ? 'npc' : 'player';
    if (!this.isSplice(owner)) return false;
    const f = this.fighter(owner);
    if (!this.alive(f)) return false;
    if (Math.hypot(proj.x - f.x, proj.y - f.y) > this.bodyR(f) + 26) return false;
    const s = this.side(owner);
    if (this.now < s.splitUntil) return true;
    if (this.now < s.splitReadyAt) return false;
    s.splitUntil = this.now + SPLIT_MS;
    s.splitReadyAt = this.now + this.splitCd(owner);
    const body = proj.body as Phaser.Physics.Arcade.Body | null;
    const ang = body && (body.velocity.x || body.velocity.y) ? Math.atan2(body.velocity.y, body.velocity.x) : 0;
    this.fx.push({ kind: 'split', x: f.x, y: f.y, bx: ang, by: 0, born: this.now, ms: SPLIT_MS + 120, col: this.col(owner), w: 0, flag: false, who: owner });
    this.sfx(owner, 'whoosh', f.x, 1.6, 0.5);
    return true;
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  dodgeTeleport(mouseX: number, mouseY: number): Pt | null {
    if (!this.isSplice('player')) return null;
    const p = this.api.player;
    if (!this.alive(p)) return null;
    let to: Pt | null = null;
    if (this.side('player').inZone && this.inZone('player', mouseX, mouseY)) {
      to = this.clamp(mouseX, mouseY, 24);
    } else if (this.storming('player')) {
      const d = Math.hypot(mouseX - p.x, mouseY - p.y);
      const k = d > CUTS_TP ? CUTS_TP / d : 1;
      to = this.clamp(p.x + (mouseX - p.x) * k, p.y + (mouseY - p.y) * k, 24);
    }
    if (!to) return null;
    const col = this.col('player');
    this.addFx('slash', p.x, p.y, to.x, to.y, 260, col, 8);
    this.addFx('ring', to.x, to.y, 0, 0, 320, col, 34);
    return to;
  }

  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  private speedMult(owner: Owner): number {
    if (!this.isSplice(owner)) return 1;
    let m = this.side(owner).inZone ? ZONE_SPEED : 1;
    if (this.storming(owner)) m *= this.focus(owner, 'blender') ? BLENDER_SPEED : CUTS_SPEED;
    return m;
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === SPLICE_ID.cuts && time < s.stormUntil) return Math.min(1, Math.max(0, s.stormUntil - time) / CUTS_MS);
    if (abilityId === SPLICE_ID.divide && s.dividingUntil > time) return Math.max(0, s.dividingUntil - time) / DIV_WINDOW;
    return null;
  }

  /** Only while the player's live element is Splice's own (the arena calls it then). */
  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    const p = this.api.player;
    if (!this.alive(p)) { this.dragFrom = null; this.ptrWas = false; return; }
    const ctx = (x = mouseX, y = mouseY): CastContext => this.api.buildPlayerContext(x, y);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const s = this.side('player');
    const down = pointer.leftButtonDown();
    const pressed = down && !this.ptrWas;
    const released = !down && this.ptrWas;
    this.ptrWas = down;

    // A lifted rock owns the mouse: click it to pick it up, click again to drop it.
    const rock = this.rocks.find((r) => r.owner === 'player' && (r.state === 'hover' || r.state === 'held'));
    if (rock) {
      if (pressed) {
        if (rock.state === 'held') {
          this.dropRock(rock, mouseX, mouseY);
        } else if (this.onRock(rock, mouseX, mouseY)) {
          rock.state = 'held';
          this.sfx('player', 'stone-rise', mouseX, 1.4, 0.4);
        }
      }
      this.dragFrom = null;
    } else if (s.dividingUntil > this.now) {
      if (pressed) this.dragFrom = { x: mouseX, y: mouseY };
      if (released && this.dragFrom) {
        this.addCut('player', this.dragFrom, { x: mouseX, y: mouseY });
        this.dragFrom = null;
      }
    } else {
      if (pressed) {
        // A drag may start anywhere within reach; further out, it starts at the edge of reach.
        const d = Math.hypot(mouseX - p.x, mouseY - p.y);
        const k = d > SLASH_REACH ? SLASH_REACH / d : 1;
        this.dragFrom = { x: p.x + (mouseX - p.x) * k, y: p.y + (mouseY - p.y) * k };
      }
      if (released && this.dragFrom) {
        const from = this.dragFrom;
        this.dragFrom = null;
        const tap = Math.hypot(mouseX - from.x, mouseY - from.y) < TAP_DRAG;
        if (p.getCooldownRatio(SPLICE_ID.slash) >= 1) {
          s.pendingStart = tap ? null : from;
          if (!p.castAbility(SPLICE_ID.slash, ctx())) s.pendingStart = null;
        }
      }
    }

    const { eKey, rKey, fKey, qKey } = this.api;
    if (just(eKey)) p.castAbility(SPLICE_ID.zone, ctx());
    if (just(rKey)) {
      // R again while dividing finishes early with the cuts made so far.
      if (s.dividingUntil > this.now) this.resolveDivide('player');
      else if (p.castAbility(SPLICE_ID.divide, ctx())) this.dragFrom = null;
    }
    if (just(fKey)) p.castAbility(SPLICE_ID.graft, ctx());
    if (just(qKey)) p.castAbility(SPLICE_ID.cuts, ctx());
  }

  private onRock(rock: Rock, x: number, y: number): boolean {
    const pose = this.rockPose(rock);
    const lifted = rock.poly.map((q) => ({ x: q.x + pose.ox, y: q.y + pose.oy - pose.raise }));
    if (pointInPoly(x, y, lifted) || pointInPoly(x, y, rock.poly)) return true;
    return Math.hypot(x - rock.cx, y - (rock.cy - pose.raise)) <= Math.max(30, rock.r * 0.8);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of [this.api.player, this.api.npc]) if (f) f.spliceOutgoingMult = 1;
    this.sides = { player: makeSide(), npc: makeSide() };
    this.lines = [];
    this.rocks = [];
    this.pits = [];
    this.fx = [];
    this.dragFrom = null;
    this.ptrWas = false;
    for (const g of [this.groundGfx, this.fxGfx, this.trayGfx]) g?.destroy();
    this.groundGfx = this.fxGfx = this.trayGfx = null;
    this.trayText?.destroy();
    this.trayText = null;
  }

  update(time: number, delta: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      s.inZone = this.isSplice(owner) && this.alive(f) && this.inZone(owner, f.x, f.y);
      if (f) f.spliceOutgoingMult = s.inZone ? ZONE_DMG_MULT : 1;
      // Divide window ran out: whatever was cut, counts.
      if (s.dividingUntil && now > s.dividingUntil) this.resolveDivide(owner);
      this.tickStorm(owner, now);
    }
    // Keys flipped to the loadout: a drag in progress is dropped, so flipping back cannot fire it.
    if (!this.api.spliceMode()) { this.dragFrom = null; this.ptrWas = false; }
    this.tickLines(now);
    this.tickRocks(now);
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.pits = this.pits.filter((p) => now - p.born < 2400);
    this.draw(time, delta);
    this.status();
  }

  private tickStorm(owner: Owner, now: number): void {
    const s = this.side(owner);
    const c = this.stormCircle(owner);
    if (!c) { s.stormZone = null; return; }
    while (now - s.stormSlashAt >= CUTS_SLASH_EVERY) {
      s.stormSlashAt += CUTS_SLASH_EVERY;
      const a = Math.random() * Math.PI * 2;
      const rr = Math.sqrt(Math.random()) * c.r * 0.85;
      const mx = c.x + Math.cos(a) * rr;
      const my = c.y + Math.sin(a) * rr;
      const sa = Math.random() * Math.PI;
      const L = 28 + Math.random() * 40;
      this.addFx('slash', mx - Math.cos(sa) * L, my - Math.sin(sa) * L, mx + Math.cos(sa) * L, my + Math.sin(sa) * L, 220, this.col(owner), 7);
    }
    while (now - s.stormTickAt >= CUTS_TICK) {
      s.stormTickAt += CUTS_TICK;
      for (const e of this.targetsOf(owner)) {
        if (Math.hypot(e.x - c.x, e.y - c.y) <= c.r + this.bodyR(e) * 0.5) this.hurt(owner, e, (CUTS_DPS * CUTS_TICK) / 1000, e.x, e.y, false, !!s.stormZone);
      }
    }
  }

  private tickLines(now: number): void {
    this.lines = this.lines.filter((l) => now - l.born < LINE_MS);
    for (const l of this.lines) {
      if (!this.simulates(l.owner)) continue;
      for (const e of this.targetsOf(l.owner)) {
        if (this.segDist(e.x, e.y, l) > this.bodyR(e) * 0.6 + LINE_W / 2) continue;
        if (now - (l.hitAt.get(e) ?? -Infinity) < LINE_HIT_MS) continue;
        l.hitAt.set(e, now);
        this.hurt(l.owner, e, LINE_DMG, e.x, e.y, false, true);
        this.addFx('slash', e.x - 14, e.y + 10, e.x + 14, e.y - 10, 200, this.col(l.owner), 6);
      }
    }
  }

  private tickRocks(now: number): void {
    const p = this.api.pointer;
    for (const rock of [...this.rocks]) {
      if (rock.state === 'lift' && now - rock.t0 >= ROCK_LIFT_MS) {
        rock.state = 'hover';
        rock.t0 = now;
      }
      if (rock.state === 'held' && rock.owner === 'player' && p) {
        rock.ox = p.worldX - rock.cx;
        rock.oy = p.worldY - rock.cy;
      }
      if ((rock.state === 'hover' || rock.state === 'held') && this.simulates(rock.owner)) {
        if (rock.autoDropAt && now >= rock.autoDropAt) {
          const tgt = this.targetsOf(rock.owner)[0];
          const slack = rock.owner === 'npc' ? this.api.npcSlack * 160 : 0;
          const x = tgt ? tgt.x + (Math.random() * 2 - 1) * slack : rock.cx;
          const y = tgt ? tgt.y + (Math.random() * 2 - 1) * slack : rock.cy;
          this.dropRock(rock, x, y);
        } else if (now - rock.t0 >= ROCK_HOVER_MS) {
          // Left alone: it falls back where it stands (or under the cursor, if held).
          this.dropRock(rock, rock.cx + rock.ox, rock.cy + rock.oy);
        }
      }
      if (rock.state === 'fall' && now - rock.t0 >= ROCK_FALL_MS) {
        this.impactRock(rock);
        this.rocks.splice(this.rocks.indexOf(rock), 1);
      }
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(time: number, _delta: number): void {
    const scene = this.api.scene;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2);
    if (!this.fxGfx) this.fxGfx = scene.add.graphics().setDepth(12);
    const g = this.groundGfx;
    const fx = this.fxGfx;
    g.clear();
    fx.clear();
    const t = time / 1000;
    const now = this.now;

    for (const owner of BOTH) {
      const s = this.side(owner);
      if (s.zone && this.isSplice(owner)) {
        const grow = Math.min(1, (now - s.zoneBorn) / 260);
        drawZone(g, s.zone.x, s.zone.y, this.zoneR(owner) * Phaser.Math.Easing.Back.Out(grow), t, this.col(owner), owner === 'player' ? 1 : 0.85, s.inZone);
      }
      const c = this.stormCircle(owner);
      if (c) drawStormEdge(g, c.x, c.y, c.r, t, this.col(owner), Math.min(1, (s.stormUntil - now) / 400));
      for (const cut of s.cuts) drawGroundCut(g, cut.ax, cut.ay, cut.bx, cut.by, t, SP.pale, 0.9, cut.ax);
    }
    for (const pit of this.pits) drawPit(g, pit.poly, this.col(pit.owner), 1 - (now - pit.born) / 2400);
    for (const l of this.lines) {
      const left = LINE_MS - (now - l.born);
      drawGroundCut(g, l.ax, l.ay, l.bx, l.by, t, this.col(l.owner), Math.min(1, left / 600), l.seed);
    }

    // The player's drag guide.
    const p = this.api.player;
    const ptr = this.api.pointer;
    // (`api.elementId` always reads `quantum` for a Splice player — the kit is carried — so ask the mode.)
    if (this.dragFrom && ptr && this.alive(p) && this.api.spliceMode()) {
      const s = this.side('player');
      const dividing = s.dividingUntil > now;
      const max = dividing ? (this.inZone('player', this.dragFrom.x, this.dragFrom.y) ? CUT_LEN_ZONE : CUT_LEN) : SLASH_LEN;
      const d = Math.hypot(ptr.worldX - this.dragFrom.x, ptr.worldY - this.dragFrom.y);
      const k = d > max ? max / d : 1;
      const ex = this.dragFrom.x + (ptr.worldX - this.dragFrom.x) * k;
      const ey = this.dragFrom.y + (ptr.worldY - this.dragFrom.y) * k;
      let gx0 = this.dragFrom.x, gy0 = this.dragFrom.y, gx1 = ex, gy1 = ey;
      if (!dividing && s.inZone && s.zone) {
        const ch = this.chord(s.zone, this.zoneR('player'), this.dragFrom, { x: ex, y: ey });
        if (ch) { gx0 = ch.ax; gy0 = ch.ay; gx1 = ch.bx; gy1 = ch.by; }
      }
      drawGuide(fx, gx0, gy0, gx1, gy1, dividing ? SP.pale : this.col('player'), t);
    }

    for (const rock of this.rocks) {
      const pose = this.rockPose(rock);
      drawRock(fx, rock.poly, pose.ox, pose.oy, pose.raise, t, this.col(rock.owner), {
        glow: rock.state === 'held' ? 1 : 0, seed: rock.seed,
      });
      if (rock.state === 'held' && rock.owner === 'player') {
        const r = splashOf(this.api.player, Phaser.Math.Clamp(rock.r, ROCK_R_MIN, ROCK_R_MAX));
        fx.lineStyle(1.5, this.col('player'), 0.6);
        fx.strokeCircle(rock.cx + pose.ox, rock.cy + pose.oy, r);
      }
    }

    for (const e of this.fx) {
      const k = Phaser.Math.Clamp((now - e.born) / e.ms, 0, 1);
      if (e.kind === 'slash') drawSlash(fx, e.x, e.y, e.bx, e.by, k, e.col, e.w);
      else if (e.kind === 'ring') drawRing(e.flag ? g : fx, e.x, e.y, e.w, k, e.col, e.flag ? 5 : 3);
      else if (e.kind === 'stitch') drawStitches(fx, e.x, e.y, k, e.col, e.flag);
      else if (e.kind === 'split') {
        // Follows the body: the halves are the fighter, cut open.
        const f = this.fighter(e.who ?? 'player');
        drawSplit(fx, f?.x ?? e.x, f?.y ?? e.y, e.bx, k, e.col);
      }
    }

    this.drawTray(t);
  }

  /** The player's tray: dim the half of every card whose set is not live, and say which is. */
  private drawTray(t: number): void {
    const rows = this.api.trayRows();
    if (!rows || !this.isSplice('player')) {
      this.trayGfx?.clear();
      this.trayText?.setVisible(false);
      return;
    }
    const scene = this.api.scene;
    if (!this.trayGfx) this.trayGfx = scene.add.graphics().setDepth(24).setScrollFactor(0);
    if (!this.trayText) {
      this.trayText = scene.add.text(0, 0, '', {
        fontSize: '10px', fontFamily: FONT_DISPLAY, color: '#d8ffe4', stroke: '#06140c', strokeThickness: 3, align: 'right',
      }).setOrigin(1, 0.5).setDepth(24).setScrollFactor(0);
    }
    const g = this.trayGfx;
    g.clear();
    const splice = this.api.spliceMode();
    const live = splice ? rows.splice : rows.loadout;
    const dim = splice ? rows.loadout : rows.splice;
    for (const r of dim) {
      g.fillStyle(0x000000, 0.55);
      g.fillRect(r.x, r.y, r.width, r.height);
    }
    const col = this.col('player');
    for (const r of live) {
      g.lineStyle(1.5, col, 0.55 + 0.2 * Math.sin(t * 3));
      g.strokeRect(r.x + 0.5, r.y + 0.5, r.width - 1, r.height - 1);
    }
    // The cut between the halves of each card.
    for (let i = 0; i < Math.min(rows.splice.length, rows.loadout.length); i++) {
      const a = rows.splice[i];
      const b = rows.loadout[i];
      const y = (a.bottom + b.top) / 2;
      g.lineStyle(1, SP.pale, 0.7);
      g.beginPath();
      g.moveTo(a.left + 4, y + 1.5);
      g.lineTo(a.right - 4, y - 1.5);
      g.strokePath();
    }
    const first = (splice ? rows.splice : rows.loadout)[0];
    if (first) {
      this.trayText.setVisible(true);
      this.trayText.setText(splice ? 'SPLICE\nRMB ⇄' : 'LOADOUT\nRMB ⇄');
      const top = rows.splice[0];
      const bottom = rows.loadout[0];
      this.trayText.setPosition(top.left - 8, (top.top + (bottom?.bottom ?? top.bottom)) / 2);
    }
  }

  private status(): void {
    if (!this.isSplice('player')) return;
    const s = this.sides.player;
    const left = s.splitReadyAt - this.now;
    this.api.setStatusIndicator('splice-split', left > 0 ? {
      name: 'Split recharging', emoji: '✂️', color: SP.pale,
      description: 'The next shot that would hit you is dodged by splitting in half once this is ready.',
      count: Math.ceil(left / 1000), suffix: 's', priority: 70,
    } : null);
    this.api.setStatusIndicator('splice-zone', s.inZone ? {
      name: 'Domination', emoji: '🟢', color: SP.green,
      description: 'In your zone: 20% more damage, 10% faster, bigger Splice abilities, and dodging to your mouse teleports.',
      priority: 65,
    } : null);
  }

  // ── Online ─────────────────────────────────────────────────────────────────

  /** The opponent's casts, drawn (and for Graft and the pickup, applied) on this machine. */
  replayNet(id: string): boolean {
    if (!id.startsWith('spl-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const seg = (i: number): Seg => ({ ax: this.mx(n(i)), ay: n(i + 1), bx: this.mx(n(i + 2)), by: n(i + 3) });
    switch (head) {
      case 'spl-sl': {
        const sg = seg(0);
        this.addFx('slash', sg.ax, sg.ay, sg.bx, sg.by, SLASH_FX_MS, this.col('npc'), n(4) ? 16 : 11);
        this.sfx('npc', 'space-slash', sg.ax, 1.2, 0.5);
        break;
      }
      case 'spl-z':
        this.setZone('npc', this.mx(n(0)), n(1));
        break;
      case 'spl-ct': {
        const sg = seg(0);
        this.side('npc').cuts.push(sg);
        this.addFx('slash', sg.ax, sg.ay, sg.bx, sg.by, SLASH_FX_MS, this.col('npc'), 9);
        break;
      }
      case 'spl-dv':
        this.resolveDivide('npc');
        break;
      case 'spl-pk':
        this.api.purgeSummons(this.mx(n(0)), n(1), Phaser.Math.Clamp(n(2), 0, 400), 'npc');
        break;
      case 'spl-dp': {
        const rock = this.rocks.find((r) => r.owner === 'npc' && r.state !== 'fall');
        if (rock) this.dropRock(rock, this.mx(n(0)), n(1));
        break;
      }
      case 'spl-gf': {
        const sg = seg(3);
        this.applyGraft('npc', this.mx(n(0)), n(1), Phaser.Math.Clamp(n(2), 0, 400), sg, !!n(7));
        break;
      }
      case 'spl-q':
        this.startStorm('npc', !!n(0));
        break;
      case 'spl-qx':
        this.side('npc').stormUntil = this.now + Phaser.Math.Clamp(n(0), 0, BLENDER_MAX_MS);
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), each read owner-side and side-effect free:
  //   Zone → everything: `npcZoneSpot` puts the zone over the fight when neither of them is in it.
  //   Zone → Click: `npcZoneSlashLive` — standing in the zone with the target inside, the cut spans it.
  //   Zone → Q: `npcStormHits` — cast inside the zone, the storm covers all of it.
  //   Zone → R: the target in the zone makes the bigger piece (and tears up their summons on it).
  //   Graft: `npcGraftSpot` (a dry run of every kit's graft) finds enemy summons worth taking —
  //     or, standing in the zone, any at all inside it.

  /** Where to put the zone so the fight is in it: between the bot and the target, nearer the target. */
  npcZoneSpot(f: Fighter): Pt {
    const n = this.api.npc;
    return this.clamp(n.x + (f.x - n.x) * 0.6, n.y + (f.y - n.y) * 0.6, 30);
  }

  /** The zone-wide cut is live: the bot is in its zone and so is the target. */
  npcZoneSlashLive(f: Fighter): boolean {
    return this.casterInZone('npc') && this.inZone('npc', f.x, f.y);
  }

  /** A storm cast now would cover the target. */
  npcStormHits(f: Fighter): boolean {
    if (this.casterInZone('npc')) return this.inZone('npc', f.x, f.y);
    const n = this.api.npc;
    return Math.hypot(f.x - n.x, f.y - n.y) < this.cutsR('npc') - 20;
  }

  /** Where a Graft would take something: the zone's middle (standing in it), or the best summon cluster in reach. */
  npcGraftSpot(): Pt | null {
    const s = this.side('npc');
    if (s.inZone && s.zone) {
      const n = this.api.graftSummons(s.zone.x, s.zone.y, this.zoneR('npc'), 'npc', undefined, true);
      return n > 0 ? { ...s.zone } : null;
    }
    const npc = this.api.npc;
    const spots: Array<Pt & { conv: boolean }> = [];
    this.api.graftSummons(npc.x, npc.y, 420, 'npc', (x, y, conv) => spots.push({ x, y, conv }), true);
    let best: Pt | null = null;
    let bestScore = 0;
    for (const sp of spots) {
      const score = spots.reduce((t, o) => t + (Math.hypot(o.x - sp.x, o.y - sp.y) <= this.graftR('npc') ? (o.conv ? 2 : 1) : 0), 0);
      if (score > bestScore) { bestScore = score; best = { x: sp.x, y: sp.y }; }
    }
    return bestScore >= 2 ? best : null;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const self = b.self;
    const tgt = b.target;
    const s = this.side('npc');
    const ready = (id: string): boolean => self.getCooldownRatio(id) >= 1;

    if (!b.skipSpecials) {
      // Zone over the fight first: everything else is bigger inside it.
      if (ready(SPLICE_ID.zone) && (!s.zone || (!s.inZone && !this.inZone('npc', tgt.x, tgt.y))
        || (this.focus('npc', 'dominion') && this.inZone('npc', tgt.x, tgt.y)))) {
        const spot = this.npcZoneSpot(tgt);
        const c = cast(SPLICE_ID.zone, spot.x, spot.y);
        if (c) return c;
      }
      if (ready(SPLICE_ID.cuts) && !this.storming('npc') && this.npcStormHits(tgt)) {
        const c = cast(SPLICE_ID.cuts);
        if (c) return c;
      }
      if (ready(SPLICE_ID.graft)) {
        const spot = this.npcGraftSpot();
        if (spot) {
          const c = cast(SPLICE_ID.graft, spot.x, spot.y);
          if (c) return c;
        }
      }
      if (ready(SPLICE_ID.divide) && !this.rocks.some((r) => r.owner === 'npc')
        && (this.inZone('npc', tgt.x, tgt.y) || b.dist < 280)) {
        const c = cast(SPLICE_ID.divide, b.aimX, b.aimY);
        if (c) return c;
      }
    }
    if (ready(SPLICE_ID.slash) && (this.npcZoneSlashLive(tgt) || b.dist < SLASH_LEN)) {
      const c = cast(SPLICE_ID.slash, b.aimX, b.aimY);
      if (c) return c;
    }

    // Movement: get into the zone when it is near the fight; in a storm, carry it onto them.
    if (this.storming('npc') && !s.stormZone) b.moveToward(tgt.x, tgt.y, 20);
    else if (s.zone && !s.inZone && Math.hypot(s.zone.x - tgt.x, s.zone.y - tgt.y) < this.zoneR('npc') + 160) {
      b.moveToward(s.zone.x, s.zone.y, this.zoneR('npc') * 0.5);
    } else if (b.dist > SLASH_LEN - 30) b.moveToward(tgt.x, tgt.y, SLASH_LEN - 60);
    else if (b.dist < 90) {
      const a = Math.atan2(self.y - tgt.y, self.x - tgt.x);
      b.moveToward(self.x + Math.cos(a) * 100, self.y + Math.sin(a) * 100, 10);
    }
    return null;
  }
}

// ── Geometry ─────────────────────────────────────────────────────────────────

function segIntersect(a: Seg, b: Seg): Pt | null {
  const rx = a.bx - a.ax, ry = a.by - a.ay;
  const sx = b.bx - b.ax, sy = b.by - b.ay;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-6) return null;
  const qx = b.ax - a.ax, qy = b.ay - a.ay;
  const t = (qx * sy - qy * sx) / den;
  const u = (qx * ry - qy * rx) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { x: a.ax + rx * t, y: a.ay + ry * t };
}

function polyArea(p: Pt[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    a += p[i].x * q.y - q.x * p[i].y;
  }
  return Math.abs(a) / 2;
}

function crosses(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  return !!segIntersect({ ax: a.x, ay: a.y, bx: b.x, by: b.y }, { ax: c.x, ay: c.y, bx: d.x, by: d.y });
}

/**
 * The biggest closed shape a set of cuts makes: 3 or 4 of them in a cycle where each crosses the
 * next, the crossings being the shape's corners. The shape does not have to be a square — only
 * closed and not self-crossing.
 */
function findShape(cuts: Seg[]): { poly: Pt[]; area: number; used: Set<number> } | null {
  let best: { poly: Pt[]; area: number; used: Set<number> } | null = null;
  const idx = cuts.map((_, i) => i);
  const perms = (arr: number[], k: number): number[][] => {
    if (k === 0) return [[]];
    const out: number[][] = [];
    arr.forEach((v, i) => {
      for (const rest of perms([...arr.slice(0, i), ...arr.slice(i + 1)], k - 1)) out.push([v, ...rest]);
    });
    return out;
  };
  for (const k of [3, 4]) {
    if (cuts.length < k) continue;
    for (const perm of perms(idx, k)) {
      if (perm[0] !== Math.min(...perm)) continue;
      const poly: Pt[] = [];
      let ok = true;
      for (let i = 0; i < k; i++) {
        const p = segIntersect(cuts[perm[i]], cuts[perm[(i + 1) % k]]);
        if (!p) { ok = false; break; }
        poly.push(p);
      }
      if (!ok) continue;
      if (k === 4 && (crosses(poly[0], poly[1], poly[2], poly[3]) || crosses(poly[1], poly[2], poly[3], poly[0]))) continue;
      const area = polyArea(poly);
      if (area < ROCK_MIN_AREA) continue;
      if (!best || area > best.area) best = { poly, area, used: new Set(perm) };
    }
  }
  return best;
}

function pointInPoly(x: number, y: number, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
