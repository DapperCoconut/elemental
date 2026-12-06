import Phaser from 'phaser';
import { Fighter, DamageOpts } from '../../entities/Fighter';
import { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import { makeElementAvatar } from './ElementAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  GLYPH_COUNT, STONE, StoneAvatar, StoneColorFn,
  drawAncients, drawAwakenSpikes, drawCallMark, drawCurseMark, drawCursedShot, drawDetonation, drawDollShatter,
  drawDollThread, drawDollTrim, drawHealBurst, drawImpale, drawLightning, drawLurchTrail, drawPin, drawRunestone,
  drawSailWave, drawScreenGlyphs,
} from './StoneVisuals';

const BOTH: Owner[] = ['player', 'npc'];
const other = (o: Owner): Owner => (o === 'player' ? 'npc' : 'player');

export const STONE_ELEMENT_ID = 'stone';
export const STONE_ID = {
  sail: 'stone-sail',
  rune: 'stone-rune',
  pin: 'stone-pin',
  awaken: 'stone-awaken',
  call: 'stone-call',
};

// ── Sailing Stone (Click) ─────────────────────────────────────────────────────
const SAIL_LEN = 190;
const SAIL_HALF = 0.5;
const SAIL_DMG = 9;
const SAIL_MS = 320;
/** Repulse: how far a hit enemy is shoved, and over how long. */
const PUSH_PX = 60;
const PUSH_MS = 180;
const CURSE_MS = 6000;
/** A cursed enemy's projectile turns into a cursed shot this often. */
const CURSE_CHANCE = 0.33;
const CURSED_SCALE = 2;
/** A runestone in the wave lurches forward along it. */
const LURCH_PX = 150;
const LURCH_MS = 320;
const RAM_DMG = 18;
const RAM_PUSH = 50;
/** Charge a runestone gains from being hit by the wave (a fifth of full). */
const SAIL_RUNE_CHARGE = 0.2;

// ── Summon Rune (E) ───────────────────────────────────────────────────────────
const RUNE_RANGE = 420;
const IMPALE_R = 34;
const IMPALE_DMG = 16;
const IMPALE_HOLD_MS = 300;
const RUNE_RISE_MS = 200;
const RUNE_MAX = 4;
const RUNE_LIFE_MS = 25000;
/** Projectile damage a runestone soaks up before it is full. */
const RUNE_FULL = 60;
const RUNE_HIT_R = 30;
/** Runestones are drawn this much bigger than the base slab. */
const RUNE_SCALE = 1.6;
/**
 * A runestone is solid: a circle this big around its base (centred RUNE_BODY_UP above its foot)
 * that no fighter can stand in. Bodies are pushed out every frame; one that cannot be pushed
 * clear (wedged against a wall or between stones) is let through that stone until it walks out.
 */
const RUNE_BODY_R = 22;
const RUNE_BODY_UP = 10;
/** Where a stone's carved face sits, for soaking shots. */
const RUNE_FACE_UP = 24;
const DET_R = 110;
const DET_DMG = 30;
const DET_HEAL = 22;

// ── Voodoo Pin (R) ────────────────────────────────────────────────────────────
const PIN_SPEED = 720;
const PIN_RANGE = 540;
const PIN_DMG = 10;
const DOLL_HP = 35;
const DOLL_MS = 15000;
const DOLL_R = 13;
/** The doll is left this far short of the victim, back along the pin's flight. */
const DOLL_BACK = 46;
const DOLL_MAX = 2;

// ── Awaken (F) ────────────────────────────────────────────────────────────────
const AWAKEN_R = 95;
const AWAKEN_DMG = 26;
/** A target pierced by several runestones takes this much of the full hit from each after the first. */
const AWAKEN_EXTRA = 0.5;
const AWAKEN_DELAY_MS = 170;
const AWAKEN_FX_MS = 650;

// ── Call of the Ancients (Q) ──────────────────────────────────────────────────
const CALL_MS = 2000;
const BOLT_R = 130;
const BOLT_DMG = 30;
/** Extra damage from a fully charged runestone (scaled by its charge). */
const BOLT_CHARGED = 45;
const BOLT_FX_MS = 520;

const FX_MS = 520;

interface Pt { x: number; y: number }

interface Rune {
  id: number;
  x: number;
  y: number;
  glyph: number;
  charge: number;
  born: number;
  /** Sliding forward after the Sailing Stone hit it. */
  lurch: { fx: number; fy: number; tx: number; ty: number; born: number; hit: Set<Fighter> } | null;
  shakeUntil: number;
  /** Bodies the stone could not push clear of itself: it lets them pass until they are out. */
  ghosts: Set<Fighter>;
}

interface Doll {
  victim: Fighter;
  x: number;
  y: number;
  hp: number;
  born: number;
  pins: number;
  hurtAt: number;
  seed: number;
  img: Phaser.GameObjects.Image | null;
  rig: BaseAvatar | null;
}

interface Pin { x: number; y: number; vx: number; vy: number; traveled: number }
interface Wave { x: number; y: number; ang: number; born: number; seed: number }
interface Spikes { x: number; y: number; born: number; seed: number; done: boolean }
interface Call { start: number }
interface Fx {
  x: number; y: number; born: number; seed: number;
  kind: 'impale' | 'det' | 'det-big' | 'bolt' | 'heal' | 'doll' | 'crumble';
}

interface Side {
  runes: Rune[];
  dolls: Doll[];
  pins: Pin[];
  waves: Wave[];
  spikes: Spikes[];
  call: Call | null;
  fx: Fx[];
  lurchTrails: { x1: number; y1: number; x2: number; y2: number; born: number }[];
}

const makeSide = (): Side => ({ runes: [], dolls: [], pins: [], waves: [], spikes: [], call: null, fx: [], lurchTrails: [] });

interface Curse { by: Owner; until: number }
interface Push { f: Fighter; dx: number; dy: number; born: number; ms: number; done: number }
interface CursedShot { by: Owner; glyph: number }

/**
 * Stone — an ancient shaman covered in stony runes. See `src/elements/stone.ts` for the keys.
 *
 * - **Sailing Stone** — a cone of repulsing purple force: shoves and curses whoever it hits.
 *   A cursed enemy's projectiles (ArenaScene's shared group) become cursed a third of the time:
 *   twice the size, purple, and they heal the Stone user for what they would have dealt — through
 *   `Projectile.hitOverride`. A runestone in the wave lurches forward and rams enemies.
 * - **Summon Rune** — a runestone erupts at the cursor, impaling whoever stands there. Hostile
 *   projectiles that touch it are soaked up and charge it (cursed shots pass through); the wave
 *   charges it a little too. Full, it detonates: a cursing blast that also heals its shaman.
 * - **Voodoo Pin** — a pin that flies through runestones; an enemy it hits gets a voodoo doll,
 *   a little copy of them (their own rig, shrunk) dropped between them and the pin. Every Stone
 *   hit that covers the doll also hits its victim, until the doll has taken 35 and shatters.
 * - **Awaken** — every runestone sprouts purple spikes around it.
 * - **Call of the Ancients** — shadows gather and glyphs cover the victim's screen; after 2s
 *   lightning detonates every runestone, harder the more each was charged.
 *
 * Online the owner's sim decides hits; the curse travels as `stn-cu` so the shooter's machine
 * (which owns its shots) rolls the cursed shots, and their heal comes back as `stn-hl`. Dolls
 * travel as `stn-dl`. Invasion: everything hits husks; husks fire no `Projectile`s, so the curse
 * only marks them there.
 */
export class StoneKit implements KitModule {
  readonly id = STONE_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: StoneColorFn;
  private readonly ncol: StoneColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private dollGfx: Phaser.GameObjects.Graphics | null = null;
  /** The Ancients' shadows: screen-space, behind the fighters. */
  private backGfx: Phaser.GameObjects.Graphics | null = null;
  /** The cursed / Call glyphs over the victim's own screen. */
  private screenGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private curses = new Map<Fighter, Curse>();
  private pushes: Push[] = [];
  private holds = new Map<Fighter, number>();
  private seenShots = new WeakSet<Projectile>();
  private cursedShots = new Map<Projectile, CursedShot>();
  private ptrWas = false;
  private runeSeq = 0;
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
  private col(owner: Owner): StoneColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private isStone(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === STONE_ELEMENT_ID : this.api.npcElementId === STONE_ELEMENT_ID;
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

  /** Every Stone hit on a body goes through here — and only on the sim that decides it. */
  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: f, sourceX: f.x, sourceY: f.y, ...opts });
  }

  private healOwner(owner: Owner, amount: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f) || amount <= 0) return;
    f.heal(Math.round(amount));
    this.addFx(owner, 'heal', f.x, f.y);
    const av = this.avatar(owner);
    if (av instanceof StoneAvatar) av.flare = 1;
  }

  private clampToArena(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private place(f: Fighter, x: number, y: number): void {
    if (!this.owns(f)) return;
    const p = this.clampToArena(x, y);
    f.setPosition(p.x, p.y);
  }

  /** Root a body for `ms` (its own machine holds it; the local player loses WASD through `isPlayerControlLost`). */
  private hold(f: Fighter, ms: number): void {
    if (!this.owns(f)) return;
    this.holds.set(f, Math.max(this.holds.get(f) ?? 0, this.now + ms));
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
  }

  private push(f: Fighter, ang: number, px: number, ms: number): void {
    if (!this.owns(f)) return;
    this.pushes = this.pushes.filter((p) => p.f !== f);
    this.pushes.push({ f, dx: Math.cos(ang) * px, dy: Math.sin(ang) * px, born: this.now, ms, done: 0 });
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

  private addFx(owner: Owner, kind: Fx['kind'], x: number, y: number): void {
    this.side(owner).fx.push({ x, y, born: this.now, seed: Math.random() * 10, kind });
  }

  private inCone(px: number, py: number, x: number, y: number, ang: number, len: number, half: number, pad = 0): boolean {
    const d = Math.hypot(px - x, py - y);
    if (d > len + pad) return false;
    if (d < pad) return true;
    return Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(py - y, px - x) - ang)) <= half + Math.asin(Math.min(1, pad / Math.max(d, 1)));
  }

  isCursed(f: Fighter | null | undefined, by?: Owner): boolean {
    if (!f) return false;
    const c = this.curses.get(f);
    return !!c && this.now < c.until && (by === undefined || c.by === by);
  }

  private curse(owner: Owner, t: Fighter): void {
    const fresh = !this.isCursed(t, owner);
    this.curses.set(t, { by: owner, until: this.now + CURSE_MS });
    if (fresh) this.sfx(owner, 'status-curse', t.x, 1, 0.45);
    if (t === this.api.npc) this.relay(owner, 'stn-cu');
  }

  // ── Damage that also reaches the dolls ─────────────────────────────────────

  /**
   * Hurt a voodoo doll: it passes the hurt on to its victim, and shatters once it has taken
   * DOLL_HP. Only the owner's sim decides (the other machine is told the doll is gone by `stn-dx`).
   */
  private hurtDoll(owner: Owner, d: Doll, dmg: number): void {
    if (!this.simulates(owner) || d.hp <= 0) return;
    const take = Math.min(d.hp, dmg);
    d.hp -= take;
    d.pins++;
    d.hurtAt = this.now;
    if (this.alive(d.victim)) this.hit(owner, d.victim, take);
    this.sfx(owner, 'nail', d.x, 1.2, 0.5);
    if (d.hp <= 0) this.shatterDoll(owner, d);
  }

  private shatterDoll(owner: Owner, d: Doll): void {
    const s = this.side(owner);
    const i = s.dolls.indexOf(d);
    if (i < 0) return;
    s.dolls.splice(i, 1);
    d.img?.destroy();
    d.rig?.destroy();
    this.addFx(owner, 'doll', d.x, d.y);
    this.sfx(owner, 'crystal-shatter', d.x, 0.8, 0.6);
    if (owner === 'player') this.relay(owner, `stn-dx:${i}`);
  }

  /** Every enemy and doll inside a circle. Bodies take `dmg` each; `then` runs on each body hit. */
  private hitCircle(owner: Owner, x: number, y: number, r: number, dmg: number, then?: (t: Fighter) => void): Fighter[] {
    const hit: Fighter[] = [];
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) > r + this.bodyR(t)) continue;
      this.hit(owner, t, dmg);
      then?.(t);
      hit.push(t);
    }
    for (const d of [...this.side(owner).dolls]) {
      if (Math.hypot(d.x - x, d.y - y) <= r + DOLL_R) this.hurtDoll(owner, d, dmg);
    }
    return hit;
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: a cone of repulsing force. Shoves and curses enemies; runestones in it lurch forward. */
  doSail(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.waves.push({ x: f.x, y: f.y, ang, born: this.now, seed: Math.random() * GLYPH_COUNT });
    this.avatar(owner)?.play('sweep', ang);
    this.sfx(owner, 'curse-cast', f.x, 1.3, 0.45);
    // Runestones lurch on every machine (they are drawn on both; the ram's damage is the owner's).
    for (const r of s.runes) {
      if (r.lurch || this.now - r.born < RUNE_RISE_MS) continue;
      if (!this.inCone(r.x, r.y, f.x, f.y, ang, SAIL_LEN, SAIL_HALF, 14)) continue;
      const la = Math.atan2(r.y - f.y, r.x - f.x);
      const to = this.clampToArena(r.x + Math.cos(la) * LURCH_PX, r.y + Math.sin(la) * LURCH_PX, 34);
      r.lurch = { fx: r.x, fy: r.y, tx: to.x, ty: to.y, born: this.now, hit: new Set() };
      this.chargeRune(owner, r, SAIL_RUNE_CHARGE);
      this.sfx(owner, 'stone-slam', r.x, 1.3, 0.4);
    }
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (!this.inCone(t.x, t.y, f.x, f.y, ang, SAIL_LEN, SAIL_HALF, this.bodyR(t))) continue;
      this.hit(owner, t, SAIL_DMG);
      this.curse(owner, t);
      this.push(t, Math.atan2(t.y - f.y, t.x - f.x), PUSH_PX, PUSH_MS);
    }
    for (const d of [...s.dolls]) {
      if (this.inCone(d.x, d.y, f.x, f.y, ang, SAIL_LEN, SAIL_HALF, DOLL_R)) this.hurtDoll(owner, d, SAIL_DMG);
    }
  }

  /** E: a runestone erupts at the cursor, impaling whoever stands there. */
  doRune(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const d = Math.hypot(tx - f.x, ty - f.y);
    const k = d > RUNE_RANGE ? RUNE_RANGE / d : 1;
    const p = this.clampToArena(f.x + (tx - f.x) * k, f.y + (ty - f.y) * k, 34);
    while (s.runes.length >= RUNE_MAX) {
      const old = s.runes.shift()!;
      this.addFx(owner, 'crumble', old.x, old.y);
    }
    s.runes.push({
      id: ++this.runeSeq, x: p.x, y: p.y, glyph: Math.floor(Math.random() * GLYPH_COUNT), charge: 0, born: this.now,
      lurch: null, shakeUntil: 0, ghosts: new Set(),
    });
    this.addFx(owner, 'impale', p.x, p.y);
    this.avatar(owner)?.play('slam', Math.atan2(p.y - f.y, p.x - f.x));
    this.sfx(owner, 'stone-rise', p.x, 0.9, 0.65);
    this.hitCircle(owner, p.x, p.y, IMPALE_R, IMPALE_DMG, (t) => this.hold(t, IMPALE_HOLD_MS));
  }

  /** R: a voodoo pin that flies through runestones. */
  doPin(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.side(owner).pins.push({
      x: f.x + Math.cos(ang) * 20, y: f.y + Math.sin(ang) * 20,
      vx: Math.cos(ang) * PIN_SPEED, vy: Math.sin(ang) * PIN_SPEED, traveled: 0,
    });
    this.avatar(owner)?.play('punch', ang);
    this.sfx(owner, 'whoosh', f.x, 1.7, 0.4);
  }

  /** F: every runestone grows spikes. */
  doAwaken(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    for (const r of s.runes) s.spikes.push({ x: r.x, y: r.y, born: this.now, seed: Math.random() * 10, done: false });
    for (const r of s.runes) r.shakeUntil = this.now + AWAKEN_DELAY_MS;
    this.avatar(owner)?.play('flex');
    this.sfx(owner, 'thorn', f.x, 0.6, 0.6);
    const av = this.avatar(owner);
    if (av instanceof StoneAvatar) av.flare = 1;
  }

  /** Q: call the Ancients. Two seconds later lightning detonates every runestone. */
  doCall(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.call = { start: this.now };
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'incantation', f.x, 0.7, 0.8);
    this.sfx(owner, 'ghost-wail', f.x, 0.6, 0.45);
  }

  // ── Runestones ─────────────────────────────────────────────────────────────

  private chargeRune(owner: Owner, r: Rune, amount: number): void {
    r.charge = Math.min(1, r.charge + amount);
    r.shakeUntil = Math.max(r.shakeUntil, this.now + 120);
  }

  /** A full runestone blows: a cursing blast, and a good heal for its shaman. */
  private detonate(owner: Owner, r: Rune): void {
    const s = this.side(owner);
    const i = s.runes.indexOf(r);
    if (i >= 0) s.runes.splice(i, 1);
    this.addFx(owner, 'det', r.x, r.y);
    this.sfx(owner, 'explosion-medium', r.x, 0.9, 0.6);
    this.api.scene.cameras.main.shake(90, 0.003);
    this.hitCircle(owner, r.x, r.y, DET_R, DET_DMG, (t) => this.curse(owner, t));
    if (this.simulates(owner)) this.healOwner(owner, DET_HEAL);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const owner of BOTH) for (const d of this.side(owner).dolls) { d.img?.destroy(); d.rig?.destroy(); }
    this.sides = { player: makeSide(), npc: makeSide() };
    this.curses.clear();
    this.pushes = [];
    this.holds.clear();
    this.seenShots = new WeakSet();
    this.cursedShots.clear();
    this.ptrWas = false;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx, this.dollGfx, this.backGfx, this.screenGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.dollGfx = this.backGfx = this.screenGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.backGfx) this.backGfx = scene.add.graphics().setDepth(2.2).setScrollFactor(0);
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.dollGfx) this.dollGfx = scene.add.graphics().setDepth(4.9);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
    if (!this.screenGfx) this.screenGfx = scene.add.graphics().setDepth(38).setScrollFactor(0);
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
    return !!(s.runes.length || s.dolls.length || s.pins.length || s.waves.length || s.spikes.length || s.call || s.fx.length);
  }

  private idle(): boolean {
    if (this.isStone('player') || this.isStone('npc')) return false;
    if (this.curses.size || this.pushes.length || this.cursedShots.size || this.playerAvatar || this.npcAvatar) return false;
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
      if (!(this.isStone(owner) && this.alive(this.fighter(owner)))) this.dropSide(owner);
      this.tickRunes(owner);
      this.tickPins(owner, dt);
      this.tickDolls(owner);
      this.tickSpikes(owner);
      this.tickCall(owner);
      this.tickEffects(owner);
    }
    this.tickShots();
    this.tickPushes();
    this.tickSolidRunes();
    this.tickCurses();
    this.draw();
    this.updateAvatars(delta);
  }

  /** The Stone on this side is gone: the ritual breaks and the dolls fall apart (the runes stay a moment, then crumble). */
  private dropSide(owner: Owner): void {
    const s = this.side(owner);
    s.call = null;
    s.pins = [];
    for (const d of s.dolls) { d.img?.destroy(); d.rig?.destroy(); }
    s.dolls = [];
    for (const r of s.runes) this.addFx(owner, 'crumble', r.x, r.y);
    s.runes = [];
  }

  private tickRunes(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    for (const r of [...s.runes]) {
      if (now - r.born > RUNE_LIFE_MS) {
        s.runes.splice(s.runes.indexOf(r), 1);
        this.addFx(owner, 'crumble', r.x, r.y);
        continue;
      }
      const l = r.lurch;
      if (l) {
        const k = Math.min(1, (now - l.born) / LURCH_MS);
        const e = Phaser.Math.Easing.Quadratic.Out(k);
        const px = r.x;
        const py = r.y;
        r.x = l.fx + (l.tx - l.fx) * e;
        r.y = l.fy + (l.ty - l.fy) * e;
        s.lurchTrails.push({ x1: px, y1: py, x2: r.x, y2: r.y, born: now });
        const ang = Math.atan2(l.ty - l.fy, l.tx - l.fx);
        if (this.simulates(owner)) {
          for (const t of this.targetsOf(owner)) {
            if (l.hit.has(t) || Math.hypot(t.x - r.x, t.y - (r.y - RUNE_BODY_UP)) > RUNE_BODY_R + 6 + this.bodyR(t)) continue;
            l.hit.add(t);
            this.hit(owner, t, RAM_DMG);
            this.push(t, ang, RAM_PUSH, 160);
            this.addFx(owner, 'impale', t.x, t.y);
            this.sfx(owner, 'stone-slam', t.x, 1.1, 0.6);
          }
          for (const d of [...s.dolls]) {
            if (Math.hypot(d.x - r.x, d.y - (r.y - RUNE_BODY_UP)) <= RUNE_BODY_R + DOLL_R && !l.hit.has(d.victim)) {
              this.hurtDoll(owner, d, RAM_DMG);
            }
          }
        }
        if (k >= 1) r.lurch = null;
      }
      if (r.charge >= 1 && now - r.born > RUNE_RISE_MS) this.detonate(owner, r);
    }
  }

  private tickPins(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const b = this.api.bounds;
    for (let i = s.pins.length - 1; i >= 0; i--) {
      const p = s.pins[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.traveled += PIN_SPEED * dt;
      let done = p.traveled >= PIN_RANGE || p.x < b.left || p.x > b.right || p.y < b.top || p.y > b.bottom;
      if (!done) {
        // It flies straight through runestones (and dolls): only a body stops it.
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - p.x, t.y - p.y) > this.bodyR(t) + 5) continue;
          done = true;
          if (!this.simulates(owner)) break; // the owner says (`stn-dl`)
          this.hit(owner, t, PIN_DMG);
          const ang = Math.atan2(p.vy, p.vx);
          this.makeDoll(owner, t, t.x - Math.cos(ang) * DOLL_BACK, t.y - Math.sin(ang) * DOLL_BACK);
          break;
        }
      }
      if (done) s.pins.splice(i, 1);
    }
  }

  /** The victim's little copy: their sprite and their own character rig, shrunk and stitched. */
  private makeDoll(owner: Owner, victim: Fighter, x: number, y: number): void {
    const s = this.side(owner);
    const p = this.clampToArena(x, y, 18);
    // One doll per victim: a fresh pin re-makes it whole.
    for (const d of [...s.dolls]) {
      if (d.victim === victim) { s.dolls.splice(s.dolls.indexOf(d), 1); d.img?.destroy(); d.rig?.destroy(); }
    }
    while (s.dolls.length >= DOLL_MAX) { const d = s.dolls.shift()!; d.img?.destroy(); d.rig?.destroy(); }
    const scene = this.api.scene;
    let img: Phaser.GameObjects.Image | null = null;
    if (victim.texture?.key && victim.texture.key !== '__MISSING') {
      img = scene.add.image(p.x, p.y, victim.texture.key).setDepth(4.8).setScale(0.55).setTint(0xe0cfae);
    }
    const elementId = victim === this.api.player ? this.api.elementId : victim === this.api.npc ? this.api.npcElementId : null;
    const rig = elementId ? makeElementAvatar(elementId, scene, (c) => c) : null;
    rig?.setRigScale(0.55);
    s.dolls.push({ victim, x: p.x, y: p.y, hp: DOLL_HP, born: this.now, pins: 1, hurtAt: this.now, seed: Math.random() * 10, img, rig });
    this.sfx(owner, 'nail', p.x, 0.9, 0.7);
    this.sfx(owner, 'curse-cast', p.x, 0.8, 0.4);
    if (victim === this.api.npc) this.relay(owner, `stn-dl:${Math.round(p.x)}:${Math.round(p.y)}`);
  }

  private tickDolls(owner: Owner): void {
    const s = this.side(owner);
    for (const d of [...s.dolls]) {
      if (!this.alive(d.victim) || this.now - d.born > DOLL_MS) this.shatterDoll(owner, d);
    }
  }

  private tickSpikes(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    const due = s.spikes.filter((sp) => !sp.done && now - sp.born >= AWAKEN_DELAY_MS);
    if (due.length) {
      // A target pierced by several runestones takes the full hit once, then less from each more.
      const struck = new Map<Fighter, number>();
      const dollStruck = new Map<Doll, number>();
      for (const sp of due) {
        sp.done = true;
        this.sfx(owner, 'thorn', sp.x, 1.2, 0.5);
        if (!this.simulates(owner)) continue;
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - sp.x, t.y - sp.y) > AWAKEN_R + this.bodyR(t)) continue;
          const n = struck.get(t) ?? 0;
          struck.set(t, n + 1);
          this.hit(owner, t, AWAKEN_DMG * (n === 0 ? 1 : AWAKEN_EXTRA), { pierce: true });
        }
        for (const d of [...s.dolls]) {
          if (Math.hypot(d.x - sp.x, d.y - sp.y) > AWAKEN_R + DOLL_R) continue;
          const n = dollStruck.get(d) ?? 0;
          dollStruck.set(d, n + 1);
          this.hurtDoll(owner, d, AWAKEN_DMG * (n === 0 ? 1 : AWAKEN_EXTRA));
        }
      }
    }
    s.spikes = s.spikes.filter((sp) => now - sp.born < AWAKEN_FX_MS);
  }

  private tickCall(owner: Owner): void {
    const s = this.side(owner);
    const c = s.call;
    if (!c) return;
    if (this.now - c.start < CALL_MS) return;
    s.call = null;
    const f = this.fighter(owner);
    this.sfx(owner, 'thunder', f.x, 0.8, 1);
    this.api.scene.cameras.main.shake(260, 0.008);
    const runes = [...s.runes];
    s.runes = [];
    for (const r of runes) {
      this.addFx(owner, 'bolt', r.x, r.y);
      this.addFx(owner, 'det-big', r.x, r.y);
      this.hitCircle(owner, r.x, r.y, BOLT_R, BOLT_DMG + BOLT_CHARGED * r.charge, (t) => this.curse(owner, t));
    }
    if (runes.length) this.sfx(owner, 'explosion-large', f.x, 0.9, 0.8);
  }

  private tickEffects(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.waves = s.waves.filter((w) => now - w.born < SAIL_MS);
    s.fx = s.fx.filter((e) => now - e.born < (e.kind === 'bolt' ? BOLT_FX_MS : FX_MS));
    s.lurchTrails = s.lurchTrails.filter((l) => now - l.born < 260);
  }

  /**
   * The shared projectile group: a cursed shooter's new shots may turn cursed (rolled on the
   * machine that owns the shot), and hostile shots that touch a runestone are soaked into it.
   */
  private tickShots(): void {
    const now = this.now;
    for (const go of this.api.projectiles.getChildren()) {
      const p = go as Projectile;
      if (!p.active) continue;
      const shooter: Owner = p.isFromPlayer ? 'player' : 'npc';
      const stoneSide = other(shooter);
      if (!this.seenShots.has(p)) {
        this.seenShots.add(p);
        const shooterF = this.fighter(shooter);
        const rolls = shooter === 'player' || !this.api.isOnline;
        if (rolls && !p.isHeal && p.damage > 0 && this.isStone(stoneSide) && this.isCursed(shooterF, stoneSide)
          && Math.random() < CURSE_CHANCE) {
          this.curseShot(p, stoneSide);
        }
      }
      if (this.cursedShots.has(p) || p.isHeal) continue;
      // Invasion: the npc slot is a co-op ally, and its shots are friendly.
      if (this.api.isInvasion && shooter === 'npc') continue;
      // Runestones soak up their shaman's enemies' shots.
      const runes = this.side(stoneSide).runes;
      if (!runes.length) continue;
      const pr = Math.max(4, p.displayWidth * 0.4);
      for (const r of runes) {
        if (now - r.born < RUNE_RISE_MS) continue;
        if (Math.hypot(p.x - r.x, p.y - (r.y - RUNE_FACE_UP)) > RUNE_HIT_R + pr) continue;
        this.chargeRune(stoneSide, r, Math.max(1, p.damage) / RUNE_FULL);
        this.sfx(stoneSide, 'stone-slam', r.x, 1.8, 0.3);
        p.setActive(false).setVisible(false);
        (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
        break;
      }
    }
    for (const p of [...this.cursedShots.keys()]) if (!p.active || !p.scene) this.cursedShots.delete(p);
  }

  /** A cursed shot: twice the size, purple, and it heals the Stone user it was aimed at. */
  private curseShot(p: Projectile, by: Owner): void {
    this.cursedShots.set(p, { by, glyph: Math.floor(Math.random() * GLYPH_COUNT) });
    p.setScale(p.scaleX * CURSED_SCALE, p.scaleY * CURSED_SCALE);
    p.setTint(0xb47bff);
    p.hitOverride = () => {
      if (!p.active) return true;
      const amount = Math.max(1, Math.round(p.damage));
      const f = this.fighter(by);
      this.healOwner(by, amount);
      this.sfx(by, 'dark-drain', f.x, 1.3, 0.55);
      // The shooter's machine owns this shot: the Stone user's own machine heals them.
      if (by === 'npc') this.relay('player', `stn-hl:${amount}`);
      p.setActive(false).setVisible(false);
      (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
      this.cursedShots.delete(p);
      return true;
    };
  }

  /**
   * Runestones are solid. Every body this sim owns is pushed out of every stone it overlaps
   * (sliding along it, never stopped dead), and its velocity into the stone is cancelled. A body
   * that still overlaps after that — pinned against the arena wall or wedged between stones, or a
   * stone that rose or lurched onto it — is let through *that* stone until it has walked clear, so
   * nobody can ever be trapped.
   */
  private tickSolidRunes(): void {
    const runes: Rune[] = [...this.sides.player.runes, ...this.sides.npc.runes];
    if (!runes.length) return;
    const bodies = new Set<Fighter>([this.api.player, this.api.npc, ...this.api.enemies]);
    const b = this.api.bounds;
    for (const f of bodies) {
      if (!this.alive(f) || !this.owns(f) || !f.body) continue;
      const fr = this.bodyR(f);
      const solid = runes.filter((r) => {
        const reach = RUNE_BODY_R + fr;
        const over = Math.hypot(f.x - r.x, f.y - (r.y - RUNE_BODY_UP)) < reach - 0.5;
        if (r.ghosts.has(f)) {
          if (!over) r.ghosts.delete(f);
          return false;
        }
        return this.now - r.born >= RUNE_RISE_MS * 0.5;
      });
      if (!solid.length) continue;
      let x = f.x;
      let y = f.y;
      const body = f.body as Phaser.Physics.Arcade.Body;
      for (let pass = 0; pass < 3; pass++) {
        let moved = false;
        for (const r of solid) {
          const cy = r.y - RUNE_BODY_UP;
          const reach = RUNE_BODY_R + fr;
          let dx = x - r.x;
          let dy = y - cy;
          let d = Math.hypot(dx, dy);
          if (d >= reach) continue;
          if (d < 0.01) {
            // Dead centre: out toward the middle of the arena.
            dx = b.centerX - r.x;
            dy = b.centerY - cy;
            d = Math.hypot(dx, dy) || 1;
          }
          const nx = dx / d;
          const ny = dy / d;
          x = r.x + nx * reach;
          y = cy + ny * reach;
          // Cancel only the part of the velocity heading into the stone: they slide round it.
          const into = body.velocity.x * nx + body.velocity.y * ny;
          if (into < 0) body.velocity.set(body.velocity.x - into * nx, body.velocity.y - into * ny);
          moved = true;
        }
        if (!moved) break;
      }
      x = Phaser.Math.Clamp(x, b.left + fr, b.right - fr);
      y = Phaser.Math.Clamp(y, b.top + fr, b.bottom - fr);
      if (x !== f.x || y !== f.y) {
        f.setPosition(x, y);
        body.updateFromGameObject?.();
      }
      // Still inside a stone after all that? Let that stone pass them until they walk out.
      for (const r of solid) {
        if (Math.hypot(x - r.x, y - (r.y - RUNE_BODY_UP)) < RUNE_BODY_R + fr - 2) r.ghosts.add(f);
      }
    }
  }

  private tickPushes(): void {
    const now = this.now;
    for (let i = this.pushes.length - 1; i >= 0; i--) {
      const p = this.pushes[i];
      const k = Math.min(1, (now - p.born) / p.ms);
      const e = Phaser.Math.Easing.Quadratic.Out(k);
      const step = e - p.done;
      p.done = e;
      if (this.alive(p.f)) this.place(p.f, p.f.x + p.dx * step, p.f.y + p.dy * step);
      if (k >= 1) this.pushes.splice(i, 1);
    }
  }

  private tickCurses(): void {
    const now = this.now;
    for (const [f, c] of this.curses) if (!this.alive(f) || now >= c.until) this.curses.delete(f);
    for (const [f, until] of this.holds) if (!this.alive(f) || now >= until) this.holds.delete(f);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const dg = this.dollGfx!;
    const ag = this.airGfx!;
    const bg = this.backGfx!;
    const sg = this.screenGfx!;
    for (const g of [gg, dg, ag, bg, sg]) g.clear();
    const now = this.now;
    const t = this.t;
    const w = this.api.width;
    const h = this.api.height;
    const me = this.api.player;

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);

      // The Ancients gather behind everything; on the victim's own screen, the glyphs.
      if (s.call) {
        const k = Math.min(1, (now - s.call.start) / CALL_MS);
        const a = Math.min(1, k * 3);
        drawAncients(bg, col, w, h, t, a);
        for (const r of s.runes) drawCallMark(gg, col, r.x, r.y - RUNE_BODY_UP, k, t);
        if (owner !== 'player' && this.alive(me)) drawScreenGlyphs(sg, col, w, h, t, a, true);
      }

      for (const l of s.lurchTrails) drawLurchTrail(gg, col, l.x1, l.y1, l.x2, l.y2, 1 - (now - l.born) / 260);
      for (const r of s.runes) {
        const rise = Math.min(1, (now - r.born) / RUNE_RISE_MS);
        const fade = Math.min(1, (RUNE_LIFE_MS - (now - r.born)) / 500);
        drawRunestone(gg, col, r.x, r.y, r.glyph, r.charge, t, rise, fade, now < r.shakeUntil ? 1 : 0, RUNE_SCALE);
      }
      for (const sp of s.spikes) drawAwakenSpikes(ag, col, sp.x, sp.y, AWAKEN_R, (now - sp.born) / AWAKEN_FX_MS, sp.seed);
      for (const wv of s.waves) drawSailWave(ag, col, wv.x, wv.y, wv.ang, SAIL_LEN, SAIL_HALF, (now - wv.born) / SAIL_MS, wv.seed);
      for (const p of s.pins) drawPin(ag, col, p.x, p.y, Math.atan2(p.vy, p.vx), t);

      for (const d of s.dolls) {
        const hurt = Math.max(0, 1 - (now - d.hurtAt) / 260);
        const life = Math.min(1, (DOLL_MS - (now - d.born)) / 400);
        const shake = hurt > 0 ? Math.sin(now * 0.08) * 2 * hurt : 0;
        if (this.alive(d.victim)) drawDollThread(gg, col, d.x, d.y, d.victim.x, d.victim.y, t, life);
        d.img?.setPosition(d.x + shake, d.y).setAlpha(life);
        if (d.rig) {
          d.rig.setFacing(this.alive(d.victim) ? Math.atan2(d.victim.y - d.y, d.victim.x - d.x) : 0);
          d.rig.update(this.api.scene.game.loop.delta, d.x + shake, d.y, life);
        }
        drawDollTrim(dg, col, d.x + shake, d.y, DOLL_R, d.hp / DOLL_HP, d.pins, t, hurt, life, d.seed);
      }

      for (const e of s.fx) {
        const k = (now - e.born) / (e.kind === 'bolt' ? BOLT_FX_MS : FX_MS);
        if (e.kind === 'impale') drawImpale(ag, col, e.x, e.y, k, e.seed);
        else if (e.kind === 'det') drawDetonation(ag, col, e.x, e.y, DET_R, k, e.seed, false);
        else if (e.kind === 'det-big') drawDetonation(ag, col, e.x, e.y, BOLT_R, k, e.seed, true);
        else if (e.kind === 'bolt') drawLightning(ag, col, e.x, e.y, this.api.bounds.top - 40, k, e.seed);
        else if (e.kind === 'heal') drawHealBurst(ag, col, e.x, e.y, k);
        else if (e.kind === 'doll') drawDollShatter(ag, col, e.x, e.y, k, e.seed);
        else drawRunestone(gg, col, e.x, e.y + k * 8, 0, 0, t, 1 - k, 1 - k, 0, RUNE_SCALE);
      }
    }

    // Cursed shots: a purple halo and a glyph on each.
    for (const [p, c] of this.cursedShots) {
      if (!p.active || !p.visible) continue;
      drawCursedShot(ag, this.col(c.by), p.x, p.y, Math.max(6, p.displayWidth * 0.45), t, c.glyph);
    }

    // The curse on bodies; on the local player's own screen, faint glyphs fading in and out.
    for (const [f, c] of this.curses) {
      if (!f.visible || f.alpha <= 0.1) continue;
      const a = Math.min(1, (c.until - now) / 400);
      drawCurseMark(ag, this.col(c.by), f.x, f.y, this.bodyR(f), t, a);
      if (f === me && !this.side(c.by).call) drawScreenGlyphs(sg, this.col(c.by), w, h, t, a, false);
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(false);
      av.setHold(s.call ? 'charge' : null, ang);
      if (av instanceof StoneAvatar) av.calling = !!s.call;
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isStone('player')) { this.ptrWas = false; return; }
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const s = this.sides.player;

    // Holding the button keeps casting as the cooldown allows.
    const down = pointer.leftButtonDown();
    this.ptrWas = down;
    if (down) p.castAbility(STONE_ID.sail, ctx());
    if (just(eKey)) p.castAbility(STONE_ID.rune, ctx());
    if (just(rKey)) p.castAbility(STONE_ID.pin, ctx());
    if (just(fKey) && s.runes.length) p.castAbility(STONE_ID.awaken, ctx());
    if (just(qKey) && !s.call) p.castAbility(STONE_ID.call, ctx());
  }

  isPlayerControlLost(): boolean {
    const me = this.api.player;
    const until = me ? this.holds.get(me) : undefined;
    return until !== undefined && this.now < until;
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === STONE_ID.call && s.call) return Math.max(0, 1 - (time - s.call.start) / CALL_MS);
    return null;
  }

  /** Online pseudo-casts: anything `stn-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('stn-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const me = this.api.player;
    switch (parts[0]) {
      case 'stn-cu':
        // The npc's Stone cursed us: our own shots (ours to roll) may now turn.
        if (this.alive(me)) this.curses.set(me, { by: 'npc', until: this.now + CURSE_MS });
        break;
      case 'stn-hl':
        // One of the npc's cursed shots reached us — on their machine. We are the Stone: heal.
        if (this.isStone('player')) this.healOwner('player', n(1));
        break;
      case 'stn-dl':
        if (this.alive(me)) this.makeDoll('npc', me, this.api.width - n(1), n(2));
        break;
      case 'stn-dx': {
        const d = this.sides.npc.dolls[n(1)];
        if (d) {
          const s = this.sides.npc;
          s.dolls.splice(s.dolls.indexOf(d), 1);
          d.img?.destroy();
          d.rig?.destroy();
          this.addFx('npc', 'doll', d.x, d.y);
        }
        break;
      }
      default:
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Sailing Stone → runestone: click through a rune lined up on the target to ram them.
  //   Sailing Stone → rune charge: a nearly-full rune near the target gets the last push.
  //   Summon Rune → Awaken: spikes only matter with a runestone near the target (or its doll).
  //   Voodoo Pin → doll: drop runes on the doll and Awaken / click it — every hit lands twice.
  //   Summon Rune → Call: the Ancients only pay with several (ideally charged) runestones near the target.
  //   Runestones soak shots: against a shooter, plant one between us.

  /** A runestone the bot can click to send ramming into the target: its position, or null. */
  npcRamAim(t: Fighter): Pt | null {
    const n = this.api.npc;
    for (const r of this.sides.npc.runes) {
      if (r.lurch || this.now - r.born < RUNE_RISE_MS) continue;
      const dr = Math.hypot(r.x - n.x, r.y - n.y);
      if (dr > SAIL_LEN - 10) continue;
      const la = Math.atan2(r.y - n.y, r.x - n.x);
      const dt = Math.hypot(t.x - r.x, t.y - r.y);
      if (dt > LURCH_PX + this.bodyR(t)) continue;
      const ta = Math.atan2(t.y - r.y, t.x - r.x);
      const off = Math.abs(Math.sin(ta - la)) * dt;
      if (Math.abs(Phaser.Math.Angle.Wrap(ta - la)) < Math.PI / 2 && off < RUNE_BODY_R + this.bodyR(t)) return { x: r.x, y: r.y };
    }
    return null;
  }

  /** Awaken would pierce something: the target, or a doll of theirs, near a runestone. */
  npcAwakenWorth(t: Fighter): boolean {
    const s = this.sides.npc;
    return s.runes.some((r) => Math.hypot(t.x - r.x, t.y - r.y) <= AWAKEN_R + this.bodyR(t) - 6
      || s.dolls.some((d) => Math.hypot(d.x - r.x, d.y - r.y) <= AWAKEN_R));
  }

  /** The Ancients would pay: two or more runestones, charged or close to the target. */
  npcCallWorth(t: Fighter): boolean {
    const runes = this.sides.npc.runes;
    if (runes.length < 2) return false;
    const charge = runes.reduce((a, r) => a + r.charge, 0);
    const near = runes.filter((r) => Math.hypot(t.x - r.x, t.y - r.y) <= BOLT_R + this.bodyR(t)).length;
    return near >= 2 || (near >= 1 && charge >= 0.8);
  }

  /** A doll of the target that a runestone could land on: its position, or null. */
  npcDollSpot(t: Fighter): Pt | null {
    const n = this.api.npc;
    const d = this.sides.npc.dolls.find((x) => x.victim === t && x.hp > 0);
    if (!d || Math.hypot(d.x - n.x, d.y - n.y) > RUNE_RANGE) return null;
    return { x: d.x, y: d.y };
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const s = this.sides.npc;

    if (!b.skipSpecials) {
      if (this.npcCallWorth(t) && !s.call) { const c = cast(STONE_ID.call); if (c) return c; }
      if (this.npcAwakenWorth(t)) { const c = cast(STONE_ID.awaken); if (c) return c; }
      // A doll: impale it with a runestone, and the rune then sits by it for Awaken.
      const doll = this.npcDollSpot(t);
      if (doll) { const c = cast(STONE_ID.rune, doll.x, doll.y); if (c) return c; }
      if (!s.dolls.some((d) => d.victim === t) && b.dist < PIN_RANGE * 0.8) { const c = cast(STONE_ID.pin); if (c) return c; }
      // Impale the target where it stands; at range against a shooter, a rune between us soaks the shots.
      if (b.dist < RUNE_RANGE) {
        const c = cast(STONE_ID.rune, t.x, t.y);
        if (c) return c;
      } else {
        const a = Math.atan2(t.y - b.self.y, t.x - b.self.x);
        const c = cast(STONE_ID.rune, b.self.x + Math.cos(a) * 70, b.self.y + Math.sin(a) * 70);
        if (c) return c;
      }
    }
    // Ram a lined-up runestone into them.
    const ram = this.npcRamAim(t);
    if (ram) { const c = cast(STONE_ID.sail, ram.x, ram.y); if (c) return c; }
    // Keep inside the wave's reach.
    const want = SAIL_LEN * 0.75;
    if (b.dist > want + 30) b.moveToward(t.x, t.y, want);
    if (b.dist < SAIL_LEN + this.bodyR(t)) return cast(STONE_ID.sail, t.x, t.y);
    return null;
  }

  /** The kit's own colours, for anyone who needs the curse purple. */
  static readonly CURSE_COLOR = STONE.purple;
}
