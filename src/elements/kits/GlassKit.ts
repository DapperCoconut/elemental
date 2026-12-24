import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  BLOW_SHAPES, BlowShape, GL, GlassAvatar, GlassColorFn, GlassWeaponKind, MOSAIC, WEAPON_KINDS,
  drawBladeWave, drawBlown, drawBreak, drawEmbedded, drawFallShadow, drawGlassWeapon, drawPunch, drawShard,
  drawSlam, drawSlash, drawTemperFlame, drawWallShatter,
} from './GlassVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const GLASS_ELEMENT_ID = 'glass';
export const GLASS_ID = {
  blow: 'glass-blow',
  forge: 'glass-forge',
  temper: 'glass-temper',
  defenestrate: 'glass-defenestrate',
  purpose: 'glass-purpose',
};

// ── Glass Blow (Click) ────────────────────────────────────────────────────────
const BLOW_MS = 500;
/** Gap after a launch before the next bulb can be started. */
const BLOW_GAP_MS = 160;
/** Online: a replica blow launches on its own if the owner's aim never arrives. */
const BLOW_FALLBACK_MS = 900;
const BULB_SPEED = 560;
const BULB_RANGE = 640;
const BULB_R = 10;
const BULB_DMG = 12;
const SHARD_SPEED = 520;
const SHARD_RANGE = 210;
const SHARD_R = 5;
const SHARD_DMG = 5;

// ── Forge (E) ─────────────────────────────────────────────────────────────────
const FORGE_MS = 2000;
const MAX_WEAPONS = 3;
const WEAPON_USES = 3;

// ── Temper (R) ────────────────────────────────────────────────────────────────
const TEMPER_MS = 5000;
const TEMPER_RATE = 5;

// ── Defenestrate (F) ──────────────────────────────────────────────────────────
const DASH_SPEED = 1150;
const DASH_MS = 270;
const GRAB_REACH = 20;
const THROW_SPEED = 1100;
const THROW_DMG = 14;
const AWAY_MS = 1400;
const FALL_MS = 550;
/** How far in from the broken wall they land. */
const LAND_IN = 120;
const EMBED_PER_THROW = 2;

// ── Glorious Purpose (Q) ──────────────────────────────────────────────────────
const PURPOSE_MS = 8000;
const PURPOSE_SPEED = 1.5;
const PURPOSE_VULN = 1.25;
const BURST_GAP_MS = 160;
const BURST_SHARDS = 3;
const ORBIT_R = 50;
const ORBIT_SPIN = 4.2;
const ORBIT_DMG = 4;
const ORBIT_HIT_GAP_MS = 450;
const ORBITERS_PER_WEAPON = 3;
// Weapon swings.
const DAGGER_SLASHES = 4;
const DAGGER_GAP_MS = 70;
const DAGGER_R = 80;
const DAGGER_HALF = 1.0;
const DAGGER_DMG = 4;
const DAGGER_NEXT_MS = 420;
const BLADE_SPEED = 720;
const BLADE_RANGE = 400;
const BLADE_W = 26;
const BLADE_DMG = 14;
const BLADE_NEXT_MS = 480;
const MACE_AHEAD = 50;
const MACE_R = 100;
const MACE_DMG = 18;
const MACE_NEXT_MS = 650;
const PUNCH_R = 70;
const PUNCH_HALF = 0.8;
const PUNCH_DMG = 7;
const PUNCH_NEXT_MS = 300;

// Focuses
/** Splinter: a bulb breaks into more shards, and they come off the walls. */
const SPLINTER_SHARDS = 5;
const SPLINTER_RANGE = 300;
const SPLINTER_THROW_DMG = 8;
/** Kiln: twice the tempering, and a hit on it sprays shards. */
const KILN_RATE = 10;
const KILN_GAP_MS = 300;
/** Glazier: a big rack forged fast, and breaking a weapon buys the rush more time. */
const GLAZIER_WEAPONS = 5;
const GLAZIER_FORGE_MS = 1200;
const GLAZIER_EXTRA_MS = 2000;
const GLAZIER_MAX_MS = 16000;
const GLAZIER_TEMPER_MS = 3000;
/** What a bulb hits for in Kiln. */
const DULL_BULB_DMG = 8;

interface Pt { x: number; y: number }

interface Weapon { kind: GlassWeaponKind; uses: number; born: number }

interface Missile {
  owner: Owner;
  kind: 'bulb' | 'shard' | 'wave';
  x: number; y: number; vx: number; vy: number;
  r: number; dmg: number;
  dist: number; range: number;
  shape: BlowShape;
  color: number;
  seed: number;
  /** Bodies this one has already hit (a wave pierces; split shards skip the body they came out of). */
  hit: Set<Fighter>;
  dead: boolean;
  /** Splinter: walls this shard may still come off. */
  bounces: number;
}

interface Orbiter { ang: number; color: number; hits: Map<Fighter, number>; len: number }

interface Throw {
  owner: Owner;
  f: Fighter;
  phase: 'fly' | 'away' | 'fall';
  t0: number;
  /** Where the flight started, and how long it takes to reach the wall. */
  sx: number; sy: number; flyMs: number;
  /** The wall point it goes through, and the wall's inward normal. */
  wx: number; wy: number; nx: number; ny: number;
  lx: number; ly: number;
  /** This sim moves the body (it owns it); otherwise the network does and this only keeps time. */
  driven: boolean;
  wasInvisible: boolean;
  hidden: boolean;
}

interface Fx { owner: Owner; kind: 'slash' | 'slam' | 'punch' | 'break' | 'wall' | 'land'; x: number; y: number; ang: number; born: number; ms: number; seed: number; color: number; flip: boolean; nx: number; ny: number; big: boolean; r?: number }
interface PendingSlash { owner: Owner; at: number; ang: number; flip: boolean }

interface Side {
  blowStart: number;
  blowShape: BlowShape;
  blowColor: number;
  blowTx: number; blowTy: number;
  /** Bot: the angular aim error to keep when the bulb launches. */
  blowErr: number;
  nextClickAt: number;
  forgeStart: number;
  forgeKind: GlassWeaponKind | null;
  /** Online: a forged kind that arrived before the cast it belongs to. */
  pendingKind: GlassWeaponKind | null;
  weapons: Weapon[];
  rot: number;
  temperUntil: number;
  purposeAt: number;
  purposeUntil: number;
  orbiters: Orbiter[];
  lastTotal: number;
  lastTemper: number;
  burstAt: number;
  dashUntil: number;
  dashVx: number; dashVy: number;
}
const makeSide = (): Side => ({
  blowStart: 0, blowShape: 'ball', blowColor: MOSAIC[2], blowTx: 0, blowTy: 0, blowErr: 0, nextClickAt: 0,
  forgeStart: 0, forgeKind: null, pendingKind: null, weapons: [], rot: 0,
  temperUntil: 0, purposeAt: 0, purposeUntil: 0, orbiters: [], lastTotal: -1, lastTemper: 0, burstAt: 0,
  dashUntil: 0, dashVx: 0, dashVy: 0,
});

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/**
 * Glass — a glass cannon that banks power and spends it in one rush. See `src/elements/glass.ts`.
 *
 * - **Glass Blow**: a 0.5s blow (bulb on the pipe), then a kit-owned bulb flies; on an enemy or a
 *   wall it splits into 3 shards 120° apart (from its travel direction, reflected off a wall).
 * - **Forge**: 2s, then a random weapon (dagger / blade / mace, 3 uses each) joins the rack at the
 *   caster's back (3 max). Weapons do nothing until Glorious Purpose.
 * - **Temper**: 5s converting 5 hp/s into `Fighter.temperedHp` (resisted, 20 max per hit — the
 *   layer itself lives in `Fighter.takeDamage`).
 * - **Defenestrate**: a dash; the first enemy touched is thrown along it through the arena wall,
 *   away (`Fighter.glassAway`, body off, invisible) for 1.4s, then falls back 120px in from the
 *   break with 2 more `Fighter.glassShards` (+5% damage taken each, all match).
 * - **Glorious Purpose**: 8s of ×1.5 speed and ×1.25 damage taken (`glassIncomingMult`); the click
 *   swings the rack in turn (punch when empty), a weapon on its last use shatters into 3 orbiting
 *   shards, and every hit taken sprays 3 shards.
 *
 * Online, casts replay on both machines; the owner's sim alone deals damage. Relays, all `gls-`:
 * `bl:x:y:shape:color` (a bulb launches — the owner's aim), `fg:kind` (what the forge made),
 * `df:wx:wy:nx:ny:lx:ly` (the victim's own sim throws itself). Invasion: `api.enemies`.
 */
export class GlassKit implements KitModule {
  readonly id = GLASS_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: GlassColorFn;
  private readonly ncol: GlassColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private backGfx: Phaser.GameObjects.Graphics | null = null;
  private fxGfx: Phaser.GameObjects.Graphics | null = null;
  private topGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private missiles: Missile[] = [];
  private throws: Throw[] = [];
  private fx: Fx[] = [];
  private slashes: PendingSlash[] = [];
  private embedded = new Set<Fighter>();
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
  private col(owner: Owner): GlassColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private glassAv(owner: Owner): GlassAvatar | null { const a = this.avatar(owner); return a instanceof GlassAvatar ? a : null; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }

  private focus(owner: Owner, name: 'splinter' | 'kiln' | 'glazier'): boolean {
    return this.api.hasFocus(owner, `glass-${name}`);
  }
  private maxWeapons(owner: Owner): number { return this.focus(owner, 'glazier') ? GLAZIER_WEAPONS : MAX_WEAPONS; }
  private forgeMs(owner: Owner): number { return this.focus(owner, 'glazier') ? GLAZIER_FORGE_MS : FORGE_MS; }
  private temperMs(owner: Owner): number { return this.focus(owner, 'glazier') ? GLAZIER_TEMPER_MS : TEMPER_MS; }

  private isGlass(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === GLASS_ELEMENT_ID : this.api.npcElementId === GLASS_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f) && !f.glassAway);
  }

  private send(id: string): void { if (this.online) this.api.broadcast(id); }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = this.glassAv(owner);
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

  /** Everyone of `owner`'s enemies inside a cone (or circle with `half` ≥ π) at (x, y). */
  private inCone(owner: Owner, x: number, y: number, ang: number, r: number, half: number): Fighter[] {
    return this.targetsOf(owner).filter((e) => {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d > r + this.bodyR(e) * 0.6) return false;
      if (half >= Math.PI || d < 12) return true;
      return Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - y, e.x - x) - ang)) <= half + Math.atan2(this.bodyR(e), Math.max(d, 1));
    });
  }

  private addFx(owner: Owner, kind: Fx['kind'], x: number, y: number, ms: number, extra: Partial<Fx> = {}): void {
    this.fx.push({ owner, kind, x, y, ang: 0, born: this.now, ms, seed: Math.floor(Math.random() * 1000), color: MOSAIC[0], flip: false, nx: 0, ny: 0, big: false, ...extra });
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

  private nearestTarget(owner: Owner, x: number, y: number): Fighter | null {
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const f of this.targetsOf(owner)) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  // ── State reads ────────────────────────────────────────────────────────────

  private purposing(owner: Owner): boolean { return this.now < this.side(owner).purposeUntil; }
  private blowing(owner: Owner): boolean { return this.side(owner).blowStart > 0; }
  private forging(owner: Owner): boolean { return this.side(owner).forgeStart > 0; }
  private dashing(owner: Owner): boolean { return this.now < this.side(owner).dashUntil; }

  /** Whether a click would do anything right now (the bot and the input both ask). */
  canClick(owner: Owner): boolean {
    const s = this.side(owner);
    if (this.now < s.nextClickAt) return false;
    return this.purposing(owner) || !this.blowing(owner);
  }

  /** Whether there is room on the rack for another forge. */
  canForge(owner: Owner): boolean {
    const s = this.side(owner);
    return !this.forging(owner) && s.weapons.length < this.maxWeapons(owner);
  }

  weaponCount(owner: Owner): number { return this.side(owner).weapons.length; }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: blow a bulb, or — during Glorious Purpose — swing the next weapon. */
  doClick(owner: Owner, tx: number, ty: number): void {
    if (!this.canClick(owner)) return;
    if (this.purposing(owner)) { this.strike(owner, tx, ty); return; }
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.blowStart = this.now;
    s.blowShape = pick(BLOW_SHAPES);
    s.blowColor = pick(MOSAIC);
    s.blowTx = tx;
    s.blowTy = ty;
    if (owner === 'npc') {
      const tg = this.nearestTarget('npc', f.x, f.y);
      s.blowErr = tg ? Phaser.Math.Angle.Wrap(Math.atan2(ty - f.y, tx - f.x) - Math.atan2(tg.y - f.y, tg.x - f.x)) : 0;
    }
    this.sfx(owner, 'whoosh', f.x, 0.6, 0.3);
  }

  private launchBulb(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.blowStart = 0;
    s.nextClickAt = this.now + BLOW_GAP_MS;
    if (!this.alive(f)) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const x = f.x + Math.cos(ang) * 34;
    const y = f.y + Math.sin(ang) * 34;
    this.missiles.push({
      owner, kind: 'bulb', x, y, vx: Math.cos(ang) * BULB_SPEED, vy: Math.sin(ang) * BULB_SPEED,
      r: BULB_R, dmg: this.focus(owner, 'kiln') ? DULL_BULB_DMG : BULB_DMG, dist: 0, range: BULB_RANGE, shape: s.blowShape, color: s.blowColor,
      seed: Math.floor(Math.random() * 1000), hit: new Set(), dead: false, bounces: 0,
    });
    this.avatar(owner)?.play('punch', ang);
    this.sfx(owner, 'crystal-chime', f.x, 1.3, 0.4);
    if (owner === 'player') this.send(`gls-bl:${Math.round(tx)}:${Math.round(ty)}:${BLOW_SHAPES.indexOf(s.blowShape)}:${MOSAIC.indexOf(s.blowColor)}`);
  }

  /** E: start forging a weapon. The owner's sim picks it; an online replica waits for `gls-fg`. */
  doForge(owner: Owner): void {
    const s = this.side(owner);
    if (!this.canForge(owner)) return;
    s.forgeStart = this.now;
    if (this.simulates(owner)) {
      s.forgeKind = pick(WEAPON_KINDS);
      if (owner === 'player') this.send(`gls-fg:${s.forgeKind}`);
    } else {
      s.forgeKind = s.pendingKind;
      s.pendingKind = null;
    }
    const f = this.fighter(owner);
    this.avatar(owner)?.play('raise');
    this.flare(owner);
    this.sfx(owner, 'hammer-forge', f.x, 1.2, 0.45);
    this.sfx(owner, 'flame-burst', f.x, 1.3, 0.3);
  }

  /** R: the refining fire. */
  doTemper(owner: Owner): void {
    const s = this.side(owner);
    s.temperUntil = this.now + this.temperMs(owner);
    const f = this.fighter(owner);
    this.avatar(owner)?.play('flex');
    this.flare(owner);
    this.sfx(owner, 'flame-burst', f.x, 0.8, 0.55);
    this.sfx(owner, 'status-burn', f.x, 0.9, 0.35);
  }

  /** F: the dash. The grab is found every frame while it runs. */
  doDefenestrate(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.dashUntil = this.now + DASH_MS;
    s.dashVx = Math.cos(ang) * DASH_SPEED;
    s.dashVy = Math.sin(ang) * DASH_SPEED;
    this.avatar(owner)?.play('dash', ang);
    this.sfx(owner, 'dash', f.x, 1.1, 0.5);
  }

  /** Q: the rush. */
  doPurpose(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.purposeAt = this.now;
    s.purposeUntil = this.now + PURPOSE_MS;
    s.rot = 0;
    s.lastTotal = f.hp + f.temperedHp;
    s.nextClickAt = Math.min(s.nextClickAt, this.now);
    // A bulb on the pipe is dropped: the hands are for weapons now.
    s.blowStart = 0;
    this.avatar(owner)?.play('raise');
    this.flare(owner);
    this.sfx(owner, 'prism', f.x, 1, 0.6);
    this.sfx(owner, 'crystal-shatter', f.x, 0.8, 0.4);
    this.api.scene.cameras.main.shake(160, 0.003);
  }

  // ── Glorious Purpose swings ────────────────────────────────────────────────

  private strike(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    if (!s.weapons.length) {
      s.nextClickAt = this.now + PUNCH_NEXT_MS;
      for (const e of this.inCone(owner, f.x, f.y, ang, PUNCH_R, PUNCH_HALF)) this.hurt(owner, e, PUNCH_DMG, f.x, f.y);
      this.addFx(owner, 'punch', f.x, f.y, 180, { ang });
      this.avatar(owner)?.play('punch', ang);
      this.sfx(owner, 'hit-light', f.x, 1.2, 0.4);
      return;
    }
    const i = s.rot % s.weapons.length;
    const w = s.weapons[i];
    switch (w.kind) {
      case 'dagger':
        s.nextClickAt = this.now + DAGGER_NEXT_MS;
        for (let k = 0; k < DAGGER_SLASHES; k++) this.slashes.push({ owner, at: this.now + k * DAGGER_GAP_MS, ang, flip: k % 2 === 1 });
        this.avatar(owner)?.play('sweep', ang);
        break;
      case 'blade': {
        s.nextClickAt = this.now + BLADE_NEXT_MS;
        this.missiles.push({
          owner, kind: 'wave', x: f.x + Math.cos(ang) * 24, y: f.y + Math.sin(ang) * 24,
          vx: Math.cos(ang) * BLADE_SPEED, vy: Math.sin(ang) * BLADE_SPEED, r: BLADE_W, dmg: BLADE_DMG,
          dist: 0, range: BLADE_RANGE, shape: 'ball', color: MOSAIC[2], seed: 0, hit: new Set(), dead: false, bounces: 0,
        });
        this.addFx(owner, 'slash', f.x, f.y, 200, { ang, color: MOSAIC[2] });
        this.avatar(owner)?.play('sweep', ang);
        this.sfx(owner, 'slash', f.x, 0.9, 0.55);
        break;
      }
      case 'mace': {
        s.nextClickAt = this.now + MACE_NEXT_MS;
        const p = this.clamp(f.x + Math.cos(ang) * MACE_AHEAD, f.y + Math.sin(ang) * MACE_AHEAD, 10);
        for (const e of this.inCone(owner, p.x, p.y, 0, splashOf(f, MACE_R), Math.PI)) this.hurt(owner, e, MACE_DMG, p.x, p.y, true);
        if (this.simulates(owner)) this.api.notifyAoe(p.x, p.y, splashOf(f, MACE_R), owner, MACE_DMG);
        this.addFx(owner, 'slam', p.x, p.y, 520, { color: MOSAIC[4], r: splashOf(f, MACE_R) });
        this.avatar(owner)?.play('slam', ang);
        this.sfx(owner, 'stone-slam', p.x, 1.2, 0.55);
        this.sfx(owner, 'crystal-shatter', p.x, 1.4, 0.3);
        this.api.scene.cameras.main.shake(110, 0.004);
        break;
      }
    }
    w.uses--;
    if (w.uses <= 0) {
      // The weapon shatters, and its pieces join the orbit.
      s.weapons.splice(i, 1);
      s.rot = s.weapons.length ? i % s.weapons.length : 0;
      for (let k = 0; k < ORBITERS_PER_WEAPON; k++) {
        s.orbiters.push({ ang: Math.random() * Math.PI * 2, color: pick(MOSAIC), hits: new Map(), len: 9 + Math.random() * 4 });
      }
      if (this.focus(owner, 'glazier')) s.purposeUntil = Math.min(s.purposeUntil + GLAZIER_EXTRA_MS, s.purposeAt + GLAZIER_MAX_MS);
      this.addFx(owner, 'break', f.x + Math.cos(ang) * 20, f.y + Math.sin(ang) * 20, 500, { big: true });
      this.sfx(owner, 'crystal-shatter', f.x, 1.1, 0.55);
    } else {
      s.rot = (i + 1) % s.weapons.length;
    }
  }

  private tickSlashes(): void {
    const now = this.now;
    const due = this.slashes.filter((p) => now >= p.at);
    if (!due.length) return;
    this.slashes = this.slashes.filter((p) => now < p.at);
    for (const p of due) {
      const f = this.fighter(p.owner);
      if (!this.alive(f)) continue;
      for (const e of this.inCone(p.owner, f.x, f.y, p.ang, DAGGER_R, DAGGER_HALF)) this.hurt(p.owner, e, DAGGER_DMG, f.x, f.y);
      this.addFx(p.owner, 'slash', f.x, f.y, 170, { ang: p.ang, color: MOSAIC[0], flip: p.flip });
      this.sfx(p.owner, 'stab', f.x, 1.3 + Math.random() * 0.2, 0.35);
    }
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const th of this.throws) this.release(th, false);
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (f) { f.glassIncomingMult = 1; f.temperedHp = 0; f.glassShards = 0; f.glassAway = false; }
    }
    for (const f of this.embedded) f.glassShards = 0;
    this.embedded = new Set();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.missiles = [];
    this.throws = [];
    this.fx = [];
    this.slashes = [];
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.backGfx, this.fxGfx, this.topGfx]) g?.destroy();
    this.backGfx = this.fxGfx = this.topGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    // The rack sits just under the rig (depth 6); effects over everything on the floor.
    if (!this.backGfx) this.backGfx = scene.add.graphics().setDepth(5.7);
    if (!this.fxGfx) this.fxGfx = scene.add.graphics().setDepth(6.4);
    if (!this.topGfx) this.topGfx = scene.add.graphics().setDepth(9.4);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new GlassAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isGlass('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isGlass('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isGlass('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isGlass('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isGlass('player') || this.isGlass('npc')) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !(this.missiles.length || this.throws.length || this.fx.length || this.slashes.length);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.backGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    const now = this.now;
    this.ensureLayers();
    this.ensureAvatars();

    for (const owner of BOTH) {
      this.tickBlow(owner);
      this.tickForge(owner);
      this.tickTemper(owner, dt);
      this.tickDash(owner, dt);
      this.tickPurpose(owner, dt);
    }
    this.tickSlashes();
    this.tickMissiles(dt);
    this.tickThrows();

    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.draw();
    this.updateAvatars(delta);
  }

  private tickBlow(owner: Owner): void {
    const s = this.side(owner);
    if (!s.blowStart) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) { s.blowStart = 0; return; }
    const age = this.now - s.blowStart;
    if (age < BLOW_MS) return;
    if (owner === 'player') {
      const a = this.aimAt('player');
      this.launchBulb('player', a.x, a.y);
    } else if (this.simulates('npc')) {
      // The bot aims where its target is now, a little led, keeping its difficulty's error.
      const tg = this.nearestTarget('npc', f.x, f.y);
      if (!tg) { this.launchBulb('npc', s.blowTx, s.blowTy); return; }
      const v = tg.body as Phaser.Physics.Arcade.Body | null;
      const lead = Math.hypot(tg.x - f.x, tg.y - f.y) / BULB_SPEED * 0.6;
      const px = tg.x + (v?.velocity.x ?? 0) * lead;
      const py = tg.y + (v?.velocity.y ?? 0) * lead;
      const ang = Math.atan2(py - f.y, px - f.x) + s.blowErr;
      this.launchBulb('npc', f.x + Math.cos(ang) * 200, f.y + Math.sin(ang) * 200);
    } else if (age >= BLOW_FALLBACK_MS) {
      // Online: the owner's `gls-bl` never came — launch where they first aimed.
      this.launchBulb('npc', s.blowTx, s.blowTy);
    }
  }

  private tickForge(owner: Owner): void {
    const s = this.side(owner);
    if (!s.forgeStart || this.now - s.forgeStart < this.forgeMs(owner)) return;
    if (!s.forgeKind) {
      // Online replica still waiting on what it is; give up after a while.
      if (this.now - s.forgeStart > this.forgeMs(owner) + 1500) s.forgeStart = 0;
      return;
    }
    s.forgeStart = 0;
    if (s.weapons.length < this.maxWeapons(owner)) s.weapons.push({ kind: s.forgeKind, uses: WEAPON_USES, born: this.now });
    s.forgeKind = null;
    const f = this.fighter(owner);
    this.flare(owner);
    this.sfx(owner, 'craft-complete', f.x, 1.2, 0.45);
    this.sfx(owner, 'crystal-chime', f.x, 1.5, 0.35);
  }

  private tickTemper(owner: Owner, dt: number): void {
    const s = this.side(owner);
    if (this.now >= s.temperUntil) return;
    const f = this.fighter(owner);
    if (!this.alive(f) || !this.simulates(owner) || !this.owns(f)) return;
    const amt = Math.min((this.focus(owner, 'kiln') ? KILN_RATE : TEMPER_RATE) * dt, Math.max(0, f.hp - 1));
    if (amt <= 0) return;
    f.hp -= amt;
    f.temperedHp += amt;
    // Moving health into a layer is not a hit: keep the purpose burst detector level.
    s.lastTotal = f.hp + f.temperedHp;
  }

  private tickDash(owner: Owner, dt: number): void {
    const s = this.side(owner);
    if (!this.dashing(owner)) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) { s.dashUntil = 0; return; }
    // The npc body is moved here offline; the player's goes through `playerVelocity`.
    if (owner === 'npc' && this.simulates('npc') && this.owns(f)) {
      const p = this.clamp(f.x + s.dashVx * dt, f.y + s.dashVy * dt, this.bodyR(f));
      (f.body as Phaser.Physics.Arcade.Body | null)?.reset(p.x, p.y);
    }
    if (!this.simulates(owner)) return;
    for (const e of this.targetsOf(owner)) {
      if (this.throws.some((th) => th.f === e)) continue;
      if (Math.hypot(e.x - f.x, e.y - f.y) > this.bodyR(e) + this.bodyR(f) * 0.5 + GRAB_REACH) continue;
      s.dashUntil = 0;
      this.grab(owner, e, Math.atan2(s.dashVy, s.dashVx));
      break;
    }
  }

  /** Where a body at (x, y) thrown along `ang` meets the arena wall, the wall's inward normal, and where it lands. */
  private wallPoint(x: number, y: number, ang: number): { wx: number; wy: number; nx: number; ny: number; lx: number; ly: number } {
    const b = this.api.bounds;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    let tBest = Infinity;
    let nx = 0;
    let ny = 0;
    if (dx > 1e-4) { const t = (b.right - x) / dx; if (t < tBest) { tBest = t; nx = -1; ny = 0; } }
    if (dx < -1e-4) { const t = (b.left - x) / dx; if (t < tBest) { tBest = t; nx = 1; ny = 0; } }
    if (dy > 1e-4) { const t = (b.bottom - y) / dy; if (t < tBest) { tBest = t; nx = 0; ny = -1; } }
    if (dy < -1e-4) { const t = (b.top - y) / dy; if (t < tBest) { tBest = t; nx = 0; ny = 1; } }
    if (!isFinite(tBest)) tBest = 0;
    const w = this.clamp(x + dx * tBest, y + dy * tBest, 4);
    const l = this.clamp(w.x + nx * LAND_IN, w.y + ny * LAND_IN, 40);
    return { wx: w.x, wy: w.y, nx, ny, lx: l.x, ly: l.y };
  }

  private grab(owner: Owner, e: Fighter, ang: number): void {
    const wp = this.wallPoint(e.x, e.y, ang);
    this.startThrow(owner, e, wp);
    const f = this.fighter(owner);
    this.avatar(owner)?.play('clap', ang);
    this.sfx(owner, 'hit-heavy', e.x, 1, 0.55);
    this.sfx(owner, 'whoosh', e.x, 0.8, 0.5);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
    // The victim's own sim throws itself online.
    if (!this.owns(e)) this.send(`gls-df:${Math.round(wp.wx)}:${Math.round(wp.wy)}:${wp.nx}:${wp.ny}:${Math.round(wp.lx)}:${Math.round(wp.ly)}`);
  }

  private startThrow(owner: Owner, e: Fighter, wp: { wx: number; wy: number; nx: number; ny: number; lx: number; ly: number }): void {
    this.throws.push({
      owner, f: e, phase: 'fly', t0: this.now, sx: e.x, sy: e.y,
      flyMs: Math.hypot(wp.wx - e.x, wp.wy - e.y) / THROW_SPEED * 1000, ...wp,
      driven: this.owns(e), wasInvisible: e.forceInvisible, hidden: false,
    });
  }

  private hide(th: Throw): void {
    const f = th.f;
    if (th.hidden) return;
    th.hidden = true;
    th.wasInvisible = f.forceInvisible;
    f.glassAway = true;
    f.forceInvisible = true;
    f.setAlpha(0);
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    if (body) { body.setVelocity(0, 0); body.enable = false; }
  }

  /** Bring a thrown body back: visible, reachable, its own again. */
  private release(th: Throw, land: boolean): void {
    const f = th.f;
    if (th.hidden) {
      th.hidden = false;
      f.glassAway = false;
      f.forceInvisible = th.wasInvisible;
      if (f.active) f.setAlpha(f.forceInvisible ? 0 : 1);
      const body = f.body as Phaser.Physics.Arcade.Body | null;
      if (body) {
        body.enable = true;
        if (th.driven && land) body.reset(th.lx, th.ly);
        else body.reset(f.x, f.y);
      }
    }
    if (land && f.active) {
      f.glassShards += EMBED_PER_THROW;
      this.embedded.add(f);
    }
  }

  private tickThrows(): void {
    const now = this.now;
    for (const th of this.throws) {
      const f = th.f;
      if (!f.active) { th.phase = 'fall'; th.t0 = -Infinity; continue; }
      if (th.phase === 'fly') {
        const k = th.flyMs > 0 ? Math.min(1, (now - th.t0) / th.flyMs) : 1;
        if (th.driven) {
          (f.body as Phaser.Physics.Arcade.Body | null)?.reset(th.sx + (th.wx - th.sx) * k, th.sy + (th.wy - th.sy) * k);
          if (f !== this.api.player && f !== this.api.npc) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, now + 200);
        }
        if (k >= 1) {
          // Through the wall.
          this.hurt(th.owner, f, this.focus(th.owner, 'splinter') ? SPLINTER_THROW_DMG : THROW_DMG, th.wx, th.wy);
          this.addFx(th.owner, 'wall', th.wx, th.wy, 1300, { nx: th.nx, ny: th.ny });
          this.sfx(th.owner, 'crystal-shatter', th.wx, 0.7, 0.75);
          this.sfx(th.owner, 'ice-shatter', th.wx, 0.9, 0.5);
          this.api.scene.cameras.main.shake(180, 0.005);
          if (f.active && f.hp > 0) this.hide(th);
          th.phase = 'away';
          th.t0 = now;
        }
      } else if (th.phase === 'away') {
        if (th.driven && f !== this.api.player && f !== this.api.npc) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, now + 200);
        if (now - th.t0 >= AWAY_MS) { th.phase = 'fall'; th.t0 = now; }
      } else if (now - th.t0 >= FALL_MS) {
        this.release(th, true);
        this.addFx(th.owner, 'land', th.lx, th.ly, 500, { big: true });
        this.sfx(th.owner, 'land', th.lx, 1, 0.6);
        this.sfx(th.owner, 'crystal-chime', th.lx, 0.9, 0.35);
        th.t0 = -1;
      }
    }
    this.throws = this.throws.filter((th) => th.t0 !== -1 && th.t0 !== -Infinity);
  }

  private tickPurpose(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!f) return;
    const on = this.purposing(owner);
    if (this.owns(f) && this.simulates(owner)) f.glassIncomingMult = on ? PURPOSE_VULN : 1;
    if (!on) {
      if (s.orbiters.length) {
        // The orbit breaks up when the rush ends.
        for (const o of s.orbiters) this.addFx(owner, 'break', f.x + Math.cos(o.ang) * ORBIT_R, f.y + Math.sin(o.ang) * ORBIT_R, 420, {});
        s.orbiters = [];
      }
      s.lastTotal = -1;
      // Kiln: a hit that chips the tempered layer sprays shards, rush or no rush.
      if (this.focus(owner, 'kiln') && this.alive(f) && f.temperedHp < s.lastTemper - 0.5 && this.now >= s.burstAt) {
        s.burstAt = this.now + KILN_GAP_MS;
        this.spray(owner, f);
      }
      s.lastTemper = f.temperedHp;
      return;
    }
    s.lastTemper = f.temperedHp;
    if (!this.alive(f)) return;
    // Every hit taken sprays shards.
    const total = f.hp + f.temperedHp;
    if (s.lastTotal >= 0 && total < s.lastTotal - 0.5 && this.now >= s.burstAt) {
      s.burstAt = this.now + BURST_GAP_MS;
      this.spray(owner, f);
    }
    s.lastTotal = total;
    // The orbit stabs.
    for (const o of s.orbiters) {
      o.ang += ORBIT_SPIN * dt;
      const ox = f.x + Math.cos(o.ang) * ORBIT_R;
      const oy = f.y + Math.sin(o.ang) * ORBIT_R;
      for (const e of this.targetsOf(owner)) {
        if (Math.hypot(e.x - ox, e.y - oy) > this.bodyR(e) + 8) continue;
        if (this.now < (o.hits.get(e) ?? 0)) continue;
        o.hits.set(e, this.now + ORBIT_HIT_GAP_MS);
        this.hurt(owner, e, ORBIT_DMG, ox, oy);
        this.sfx(owner, 'stab', e.x, 1.6, 0.25);
      }
    }
  }

  private spray(owner: Owner, f: Fighter): void {
    const base = Math.random() * Math.PI * 2;
    for (let k = 0; k < BURST_SHARDS; k++) this.spawnShard(owner, f.x, f.y, base + (k / BURST_SHARDS) * Math.PI * 2 + (Math.random() - 0.5) * 0.6, null);
    this.sfx(owner, 'crystal-shatter', f.x, 1.6, 0.3);
  }

  private spawnShard(owner: Owner, x: number, y: number, ang: number, skip: Fighter | null): void {
    const splinter = this.focus(owner, 'splinter');
    this.missiles.push({
      owner, kind: 'shard', x, y, vx: Math.cos(ang) * SHARD_SPEED, vy: Math.sin(ang) * SHARD_SPEED,
      r: SHARD_R, dmg: SHARD_DMG, dist: 0, range: splinter ? SPLINTER_RANGE : SHARD_RANGE, shape: 'spike', color: pick(MOSAIC),
      seed: Math.floor(Math.random() * 1000), hit: skip ? new Set([skip]) : new Set(), dead: false, bounces: splinter ? 1 : 0,
    });
  }

  /** A bulb breaks: 3 shards, 120° apart, the first along `ang`. */
  private split(m: Missile, x: number, y: number, ang: number, skip: Fighter | null): void {
    m.dead = true;
    const n = this.focus(m.owner, 'splinter') ? SPLINTER_SHARDS : 3;
    for (let k = 0; k < n; k++) this.spawnShard(m.owner, x, y, ang + (k * Math.PI * 2) / n, skip);
    this.addFx(m.owner, 'break', x, y, 380, {});
    this.sfx(m.owner, 'crystal-shatter', x, 1.3, 0.4);
  }

  private tickMissiles(dt: number): void {
    const b = this.api.bounds;
    for (const m of this.missiles) {
      if (m.dead) continue;
      const step = Math.hypot(m.vx, m.vy) * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.dist += step;
      // Walls.
      const hitX = m.x < b.left + m.r || m.x > b.right - m.r;
      const hitY = m.y < b.top + m.r || m.y > b.bottom - m.r;
      if (hitX || hitY) {
        const p = this.clamp(m.x, m.y, m.r + 1);
        if (m.kind === 'bulb') {
          const rvx = hitX ? -m.vx : m.vx;
          const rvy = hitY ? -m.vy : m.vy;
          this.split(m, p.x, p.y, Math.atan2(rvy, rvx), null);
        } else if (m.bounces > 0) {
          m.bounces--;
          m.x = p.x;
          m.y = p.y;
          if (hitX) m.vx = -m.vx;
          if (hitY) m.vy = -m.vy;
        } else {
          m.dead = true;
          if (m.kind === 'wave') this.addFx(m.owner, 'break', p.x, p.y, 300, {});
        }
        continue;
      }
      // Bodies.
      for (const e of this.targetsOf(m.owner)) {
        if (m.hit.has(e)) continue;
        if (Math.hypot(e.x - m.x, e.y - m.y) > this.bodyR(e) + m.r) continue;
        m.hit.add(e);
        this.hurt(m.owner, e, m.dmg, m.x, m.y);
        if (m.kind === 'bulb') { this.split(m, m.x, m.y, Math.atan2(m.vy, m.vx), e); break; }
        if (m.kind === 'shard') { m.dead = true; this.sfx(m.owner, 'stab', e.x, 1.5, 0.3); break; }
        // A wave goes on through.
        this.sfx(m.owner, 'slash', e.x, 1.3, 0.35);
      }
      if (!m.dead && m.dist >= m.range) {
        if (m.kind === 'bulb') this.split(m, m.x, m.y, Math.atan2(m.vy, m.vx), null);
        else m.dead = true;
      }
    }
    this.missiles = this.missiles.filter((m) => !m.dead);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const bg = this.backGfx!;
    const fg = this.fxGfx!;
    const tg = this.topGfx!;
    bg.clear();
    fg.clear();
    tg.clear();
    const now = this.now;
    const t = this.t;

    // The rack: stored weapons hung behind each Glass, fanned out away from where it faces.
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!this.alive(f) || f.glassAway) continue;
      const alpha = f.forceInvisible ? 0 : f.alpha;
      if (alpha <= 0) continue;
      const face = this.aimOf(owner);
      const n = s.weapons.length;
      s.weapons.forEach((w, i) => {
        const spread = n > 1 ? (i - (n - 1) / 2) * 0.55 : 0;
        const a = face + Math.PI + spread;
        const bob = Math.sin(t * 2 + i * 1.7) * 1.5;
        const hx = f.x + Math.cos(a) * 12;
        const hy = f.y + Math.sin(a) * 12 - 6 + bob;
        // Hilts toward the body, blades pointing up and out like a rack of swords on its back.
        const point = Math.atan2(Math.sin(a) * 0.6 - 0.4, Math.cos(a) * 0.6);
        const fresh = Math.max(0, 1 - (now - w.born) / 600);
        const active = this.purposing(owner) && i === s.rot % n;
        if (active) {
          bg.fillStyle(GL.white, (0.2 + Math.sin(t * 10) * 0.08) * alpha);
          bg.fillCircle(hx + Math.cos(point) * 12, hy + Math.sin(point) * 12, 12);
        }
        drawGlassWeapon(bg, this.col(owner), w.kind, hx, hy, point, 0.85, alpha, w.uses, t, fresh);
      });
      // The orbit of broken weapons.
      for (const o of s.orbiters) {
        const ox = f.x + Math.cos(o.ang) * ORBIT_R;
        const oy = f.y + Math.sin(o.ang) * ORBIT_R;
        drawShard(fg, ox, oy, o.ang + Math.PI / 2, o.len, this.col(owner)(o.color), alpha);
        fg.lineStyle(1, GL.white, 0.25 * alpha);
        fg.beginPath();
        fg.arc(f.x, f.y, ORBIT_R, o.ang - 0.5, o.ang);
        fg.strokePath();
      }
      // Temper flames in front of the body (the rig draws the ones behind).
      if (now < s.temperUntil && this.isGlass(owner)) drawTemperFlame(tg, f.x, f.y, t, Math.min(1, (s.temperUntil - now) / 300) * alpha, false, this.col(owner));
    }

    for (const m of this.missiles) {
      const ang = Math.atan2(m.vy, m.vx);
      const col = this.col(m.owner);
      if (m.kind === 'bulb') drawBlown(fg, m.shape, m.x, m.y, ang, m.r, col(m.color), 1, t);
      else if (m.kind === 'shard') drawShard(fg, m.x, m.y, ang, 10, col(m.color), Math.min(1, (m.range - m.dist) / 50));
      else drawBladeWave(fg, m.x, m.y, ang, m.r, col(m.color), Math.min(1, (m.range - m.dist) / 80), t);
    }

    for (const e of this.fx) {
      const k = Phaser.Math.Clamp((now - e.born) / e.ms, 0, 1);
      const col = this.col(e.owner);
      switch (e.kind) {
        case 'slash': drawSlash(fg, e.x, e.y, e.ang, e.color === MOSAIC[2] ? 60 : DAGGER_R, DAGGER_HALF, k, col(e.color), e.flip); break;
        case 'slam': drawSlam(fg, e.x, e.y, e.r ?? MACE_R, k, e.seed, col(e.color), col); break;
        case 'punch': drawPunch(fg, e.x, e.y, e.ang, k, col); break;
        case 'break': drawBreak(fg, e.x, e.y, k, e.seed, e.big, col); break;
        case 'wall': drawWallShatter(tg, e.x, e.y, e.nx, e.ny, k, e.seed); break;
        case 'land': drawBreak(fg, e.x, e.y, k, e.seed, true, col); break;
      }
    }

    for (const th of this.throws) {
      if (th.phase === 'fly' && th.f.active) {
        // A streak of glitter behind the thrown body.
        for (let i = 1; i <= 4; i++) {
          const a = Math.atan2(th.wy - th.f.y, th.wx - th.f.x);
          drawShard(fg, th.f.x - Math.cos(a) * i * 12, th.f.y - Math.sin(a) * i * 12, a, 8 - i, MOSAIC[i], 1 - i * 0.2);
        }
      } else if (th.phase === 'fall') {
        drawFallShadow(fg, th.lx, th.ly, Phaser.Math.Clamp((now - th.t0) / FALL_MS, 0, 1), t);
      }
    }

    // Shards stuck in bodies.
    for (const f of this.embedded) {
      if (!this.alive(f) || f.glassAway || f.glassShards <= 0) continue;
      drawEmbedded(tg, f.x, f.y, f.glassShards, t, f.forceInvisible ? 0 : f.alpha);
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
      const gav = this.glassAv(owner);
      if (gav) {
        gav.temper = this.now < s.temperUntil ? Math.min(1, (s.temperUntil - this.now) / 300) : 0;
        gav.purpose = this.purposing(owner) ? Math.min(1, (s.purposeUntil - this.now) / 300) : 0;
        gav.blowing = s.blowStart ? Math.min(1, (this.now - s.blowStart) / BLOW_MS) : 0;
        gav.blowShape = s.blowShape;
        gav.blowColor = s.blowColor;
        gav.forging = s.forgeStart ? Math.min(1, (this.now - s.forgeStart) / this.forgeMs(owner)) : 0;
        gav.forgeKind = s.forgeStart ? (s.forgeKind ?? 'blade') : null;
      }
      av.setHold(s.blowStart ? 'reach' : this.dashing(owner) ? 'ride' : null, ang);
      av.update(delta, f.x, f.y, f.forceInvisible || f.glassAway ? 0 : f.alpha);
    }
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (this.dashing(owner)) { const s = this.side(owner); return Math.atan2(s.dashVy, s.dashVx); }
    const a = this.aimAt(owner);
    return a.x === f.x && a.y === f.y ? f.facingAngle : Math.atan2(a.y - f.y, a.x - f.x);
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isGlass('player')) return;
    const p = this.api.player;
    if (!this.alive(p) || p.glassAway) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    // Hold to keep blowing (or swinging, in Glorious Purpose).
    const down = pointer.leftButtonDown();
    if (down && this.canClick('player')) p.castAbility(GLASS_ID.blow, ctx());
    if (just(eKey) && this.canForge('player')) p.castAbility(GLASS_ID.forge, ctx());
    if (just(rKey)) p.castAbility(GLASS_ID.temper, ctx());
    if (just(fKey) && !this.dashing('player')) p.castAbility(GLASS_ID.defenestrate, ctx());
    if (just(qKey)) p.castAbility(GLASS_ID.purpose, ctx());
  }

  getPlayerSpeedMult(): number { return this.isGlass('player') && this.purposing('player') ? PURPOSE_SPEED : 1; }
  getNpcSpeedMult(): number { return this.isGlass('npc') && this.purposing('npc') ? PURPOSE_SPEED : 1; }

  playerVelocity(): { vx: number; vy: number } | null {
    const p = this.api.player;
    if (!p) return null;
    if (this.throws.some((th) => th.f === p && th.driven)) return { vx: 0, vy: 0 };
    if (this.isGlass('player') && this.dashing('player')) {
      const s = this.side('player');
      return { vx: s.dashVx, vy: s.dashVy };
    }
    return null;
  }

  isPlayerControlLost(): boolean {
    const p = this.api.player;
    return !!p && this.throws.some((th) => th.f === p);
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n) return false;
    if (this.throws.some((th) => th.f === n)) return true;
    return this.isGlass('npc') && this.dashing('npc');
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === GLASS_ID.purpose && time < s.purposeUntil) return Phaser.Math.Clamp((s.purposeUntil - time) / PURPOSE_MS, 0, 1);
    if (abilityId === GLASS_ID.temper && time < s.temperUntil) return Math.max(0, s.temperUntil - time) / this.temperMs('player');
    if (abilityId === GLASS_ID.forge && s.forgeStart) return Math.min(1, (time - s.forgeStart) / this.forgeMs('player'));
    if (abilityId === GLASS_ID.blow && s.blowStart) return Math.min(1, (time - s.blowStart) / BLOW_MS);
    return null;
  }

  /** Online pseudo-casts: anything `gls-`. Our `npc` side is the sender's Glass. */
  replayNet(id: string): boolean {
    if (!id.startsWith('gls-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    switch (head) {
      case 'gls-bl': {
        const s = this.side('npc');
        s.blowShape = BLOW_SHAPES[n(2)] ?? s.blowShape;
        s.blowColor = MOSAIC[n(3)] ?? s.blowColor;
        // Any blow still on the pipe launches now, where they aimed.
        this.launchBulb('npc', n(0), n(1));
        break;
      }
      case 'gls-fg': {
        const kind = (WEAPON_KINDS as string[]).includes(rest[0]) ? rest[0] as GlassWeaponKind : null;
        const s = this.side('npc');
        if (s.forgeStart && !s.forgeKind) s.forgeKind = kind;
        else s.pendingKind = kind;
        break;
      }
      case 'gls-df': {
        const me = this.api.player;
        if (!this.alive(me) || this.throws.some((th) => th.f === me)) break;
        this.startThrow('npc', me, { wx: n(0), wy: n(1), nx: n(2), ny: n(3), lx: n(4), ly: n(5) });
        break;
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), each read owner-side and side-effect free:
  //   Forge → Glorious Purpose: the rush is only worth it with weapons on the rack —
  //     `npcPurposeReady` wants 2+ (or 1 with the target low).
  //   Temper → Glorious Purpose: tempered health soaks the rush's vulnerability, so the bot
  //     tempers first when the rush is next (`npcWantsTemper`).
  //   Defenestrate → everything: embedded shards amplify every later hit, so the bot throws
  //     before it rushes when both are up (`npcThrowLine`: a target in dash reach).
  //   Glorious Purpose → orbit / burst: during the rush the bot closes to melee, where the
  //     orbiting shards stab and the shards it sprays when hit land on the attacker.
  //   Glass Blow → walls: a bulb that misses still splits on the wall behind its target.

  /** The rush has something to swing: 2+ weapons, or 1 when the target is nearly dead. */
  npcPurposeReady(target: Fighter): boolean {
    const n = this.weaponCount('npc');
    return n >= (this.focus('npc', 'glazier') ? 4 : 2) || (n >= 1 && target.hp / Math.max(1, target.maxHp) < 0.35);
  }

  /** Temper now: the rush is up and ready to go, or the bot is getting low with nothing tempered. */
  npcWantsTemper(self: Fighter, target: Fighter): boolean {
    if (self.temperedHp > 15) return false;
    // Kiln: tempered health is the weapon, so keep some up.
    if (this.focus('npc', 'kiln') && self.hp / Math.max(1, self.maxHp) > 0.35) return true;
    const rushNext = self.getCooldownRatio(GLASS_ID.purpose) >= 1 && this.npcPurposeReady(target);
    return rushNext || self.hp / Math.max(1, self.maxHp) < 0.6;
  }

  /** The target is inside the dash's reach and not already being thrown. */
  npcThrowLine(self: Fighter, target: Fighter): boolean {
    if (target.glassAway || this.throws.some((th) => th.f === target)) return false;
    const reach = DASH_SPEED * DASH_MS / 1000 + this.bodyR(target) + GRAB_REACH;
    return Math.hypot(target.x - self.x, target.y - self.y) < reach * 0.9;
  }

  /** How far the next swing reaches. */
  npcSwingReach(): number {
    const s = this.side('npc');
    if (!s.weapons.length) return PUNCH_R;
    const w = s.weapons[s.rot % s.weapons.length];
    return w.kind === 'blade' ? BLADE_RANGE - 40 : w.kind === 'mace' ? MACE_AHEAD + MACE_R * 0.8 : DAGGER_R;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const self = b.self;
    const tgt = b.target;
    if (tgt.glassAway) {
      // They are out through the wall: get ready under where they will land.
      const th = this.throws.find((x) => x.f === tgt);
      if (th) b.moveToward(th.lx, th.ly, 90);
      if (this.canForge('npc') && self.getCooldownRatio(GLASS_ID.forge) >= 1) return cast(GLASS_ID.forge);
      return null;
    }

    // The rush: close in and swing.
    if (this.purposing('npc')) {
      b.moveToward(tgt.x, tgt.y, 40);
      if (this.canClick('npc') && b.dist <= this.npcSwingReach()) return cast(GLASS_ID.blow, tgt.x, tgt.y);
      return null;
    }

    if (!b.skipSpecials) {
      const qReady = self.getCooldownRatio(GLASS_ID.purpose) >= 1 && this.npcPurposeReady(tgt);
      if (self.getCooldownRatio(GLASS_ID.temper) >= 1 && this.npcWantsTemper(self, tgt)) {
        const c = cast(GLASS_ID.temper);
        if (c) return c;
      }
      // Throw first, then rush the shards.
      if (self.getCooldownRatio(GLASS_ID.defenestrate) >= 1 && this.npcThrowLine(self, tgt)) {
        const c = cast(GLASS_ID.defenestrate, tgt.x, tgt.y);
        if (c) return c;
      }
      if (qReady && b.dist < 320 && (self.getCooldownRatio(GLASS_ID.defenestrate) < 1 || tgt.glassShards > 0)) {
        const c = cast(GLASS_ID.purpose);
        if (c) return c;
      }
      if (this.canForge('npc') && self.getCooldownRatio(GLASS_ID.forge) >= 1 && b.dist > 150) {
        const c = cast(GLASS_ID.forge);
        if (c) return c;
      }
    }

    if (this.canClick('npc') && !this.blowing('npc')) {
      const c = cast(GLASS_ID.blow);
      if (c) return c;
    }

    // Keep a range to blow from; walk in when the throw or the rush is coming up.
    const closing = self.getCooldownRatio(GLASS_ID.defenestrate) >= 1 || self.getCooldownRatio(GLASS_ID.purpose) >= 1;
    if (b.dist > (closing ? 220 : 340)) b.moveToward(tgt.x, tgt.y, closing ? 180 : 280);
    else if (!closing && b.dist < 170) {
      const a = Math.atan2(self.y - tgt.y, self.x - tgt.x);
      b.moveToward(self.x + Math.cos(a) * 120, self.y + Math.sin(a) * 120, 10);
    }
    return null;
  }
}
