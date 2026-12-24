import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import { Projectile } from '../../combat/Projectile';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { AR, ArcanaAvatar, ArcanaColorFn, SCHOOLS, School, drawManaOrb } from './ArcanaVisuals';
import { ArcanaRadial } from './ArcanaRadial';
import { ArcanaFamiliars } from './ArcanaFamiliar';
import { ArcanaRealms } from './ArcanaRealms';
import { ArcanaSpells } from './ArcanaSpells';
import { FireFx } from './FireVisuals';
import { WaterFx } from './WaterVisuals';
import { LifeFx } from './LifeVisuals';
import { AirFx } from './AirVisuals';
import { EarthFx } from './EarthVisuals';
import { pierceBurst } from './AirBladeVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const ARCANA_ELEMENT_ID = 'arcana';
export const ARCANA_ID = {
  crux: 'arcana-crux',
  spellbook: 'arcana-spellbook',
  side: 'arcana-side',
  meditate: 'arcana-meditate',
  teleport: 'arcana-teleport',
};

// ── Click: Elemental Crux ─────────────────────────────────────────────────────
/** Per-school gap between Crux casts (the ability's own cooldown is the shortest of them). */
const CRUX_GAP: Record<School, number> = { fire: 560, water: 300, life: 620, air: 680, earth: 950 };
const CRUX_FIRE_DMG = 14;
const CRUX_FIRE_SPEED = 500;
const CRUX_WATER_DMG = 6;
const CRUX_WATER_SPEED = 600;
const CRUX_LIFE_DMG = 6;
const CRUX_LIFE_SPREAD = 12 * Math.PI / 180;
const CRUX_LIFE_SPEED = 460;
const CRUX_AIR_DMG = 11;
const CRUX_AIR_REACH = 72;
const CRUX_AIR_HALF_W = 22;
const CRUX_AIR_LUNGE = 30;
const CRUX_EARTH_DMG = 15;
const CRUX_EARTH_DASH = 110;
const SHOT_LIFE_MS = 1400;

// ── F: Meditate ───────────────────────────────────────────────────────────────
const MANA_EVERY_MS = 1100;
const MANA_MAX = 7;
const MANA_SPEED = 60;
const MANA_LIFE_MS = 9000;
const MANA_CATCH_R = 30;
const MANA_CD_MS = 500;
const MANA_WISP_MS = 1500;

/** Bot re-picks its school at most this often. */
const BOT_SWAP_MS = 1400;

// Focuses
/** Best Friend: the familiar's own numbers are in `ArcanaFamiliar`. */
const FRIEND_FAM_DMG = 1.4;
const FRIEND_CRUX = 0.7;
/** Polymath: a swap charges the next Crux, at most this often. */
const POLY_EVERY_MS = 2000;
const POLY_CHARGED = 2;
const POLY_PLAIN = 0.7;
const POLY_REFUND_MS = 1000;

interface Side {
  sel: number;
  /** The Side-Spell's own pick (-1 until chosen). */
  side: number;
  meditating: boolean;
  cruxReadyAt: number;
  speedUntil: number;
  nextManaAt: number;
  botSwapAt: number;
  rDownAt: number;
  rHeld: boolean;
  /** Polymath: the next Crux is charged, and when another swap may charge one. */
  charged: boolean;
  chargeAt: number;
}

const makeSide = (): Side => ({
  sel: 0, side: -1, meditating: false, cruxReadyAt: 0, speedUntil: 0, nextManaAt: 0, botSwapAt: 0, rDownAt: 0, rHeld: false, charged: false, chargeAt: 0,
});

interface ManaOrb { owner: Owner; x: number; y: number; vx: number; vy: number; born: number; seed: number }
interface Shot { p: Projectile; dieAt: number }
interface Push { vx: number; vy: number; until: number }

/** What the kit's helper systems (familiars, realms, spells) can reach. */
export interface ArcanaHost {
  readonly api: KitArenaApi;
  readonly now: number;
  readonly t: number;
  readonly familiars: ArcanaFamiliars;
  readonly realms: ArcanaRealms;
  readonly spells: ArcanaSpells;
  readonly fx: Record<Owner, { fire: FireFx; water: WaterFx; life: LifeFx; air: AirFx; earth: EarthFx }>;
  readonly groundGfx: Phaser.GameObjects.Graphics;
  readonly airGfx: Phaser.GameObjects.Graphics;
  readonly skyGfx: Phaser.GameObjects.Graphics;
  fighter(owner: Owner): Fighter;
  other(owner: Owner): Owner;
  alive(f: Fighter | null | undefined): f is Fighter;
  isArcana(owner: Owner): boolean;
  simulates(owner: Owner): boolean;
  targetsOf(owner: Owner): Fighter[];
  nearestTarget(owner: Owner, x: number, y: number, within?: number): Fighter | null;
  bodyR(f: Fighter): number;
  hurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number, dot?: boolean): number;
  /** A blast radius as this side's splash charms make it. Wrap once, for the hit and the art. */
  splash(owner: Owner, r: number): number;
  aoe(owner: Owner, x: number, y: number, r: number, dmg: number, opts?: { stunMs?: number; push?: number; dot?: boolean }): void;
  stun(owner: Owner, t: Fighter, ms: number): void;
  push(f: Fighter, vx: number, vy: number, ms: number): void;
  place(f: Fighter, x: number, y: number, hold?: boolean): void;
  shoot(owner: Owner, tex: string, x: number, y: number, ang: number, speed: number, dmg: number, scale?: number): Projectile | null;
  sfx(owner: Owner, name: string, x: number, rate?: number, volume?: number): void;
  col(owner: Owner): ArcanaColorFn;
  relay(owner: Owner, id: string): void;
  school(owner: Owner): School;
  aimOf(owner: Owner): number;
  aimPoint(owner: Owner): { x: number; y: number };
  avatar(owner: Owner): BaseAvatar | null;
  clamp(x: number, y: number, pad?: number): { x: number; y: number };
  segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number;
  speedBoost(owner: Owner, ms: number): void;
  familiarNear(owner: Owner): boolean;
  meditating(owner: Owner): boolean;
  /** Which side a shared-group projectile belongs to. */
  projOwner(p: Phaser.GameObjects.GameObject): Owner;
  spend(p: Phaser.GameObjects.GameObject): void;
}

/**
 * Magic (element id `arcana`; `magic` is Math). See `src/elements/arcana.ts`.
 *
 * - **Familiar** — a small copy of the selected school's fighter tags along and fights with that
 *   element's own abilities at half damage (`ArcanaFamiliar`). 100 HP; a dead familiar is a wisp for 20s.
 * - **Elemental Crux (click)** — the selected school's primary, a little weaker. Right click opens the
 *   circle menu (`ArcanaRadial`) that picks the school; in Earth a small stone shield rides in front.
 * - **Spellbook (E)** and **Side-Spell (R)** — `ArcanaSpells`. R keeps its own pick; hold R to re-pick.
 * - **Meditate (F)** — toggle: the familiar shrinks to a passive wisp and mana orbs drift in from the
 *   arena's sides; each one caught trims every cooldown and the familiar's wisp time.
 * - **Teleportation (Q)** — 12s realm of the selected school (`ArcanaRealms`).
 *
 * Damage is decided on the owner's sim. Online relays (`arc-*`): `arc-sel:<i>` school, `arc-rs:<i>`
 * Side-Spell pick, `arc-md:<0|1>` meditate, `arc-sw` Rescue Beam swap, `arc-st:<ms>` a stun on the
 * receiver, `arc-fd:<n>` damage to the receiver's familiar, `arc-fh:<hp>` the sender's familiar HP.
 */
export class ArcanaKit implements KitModule, ArcanaHost {
  readonly id = ARCANA_ELEMENT_ID;
  readonly api: KitArenaApi;
  readonly familiars: ArcanaFamiliars;
  readonly realms: ArcanaRealms;
  readonly spells: ArcanaSpells;
  fx!: Record<Owner, { fire: FireFx; water: WaterFx; life: LifeFx; air: AirFx; earth: EarthFx }>;
  private readonly pcol: ArcanaColorFn;
  private readonly ncol: ArcanaColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;
  private radial: ArcanaRadial | null = null;
  private rightWasDown = false;
  private fxScene: Phaser.Scene | null = null;

  private gGround: Phaser.GameObjects.Graphics | null = null;
  private gAir: Phaser.GameObjects.Graphics | null = null;
  private gSky: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private mana: ManaOrb[] = [];
  private shots: Shot[] = [];
  private pushes = new Map<Fighter, Push>();
  /** Stuns this kit put on someone, scene clock — the player's body is held here. */
  private stuns = new Map<Fighter, number>();
  private famHpSentAt = 0;
  private famHpSent = -1;
  t = 0;

  constructor(api: KitArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
    // The familiar's blows go through its own host, so Best Friend can weigh them apart from the caster's.
    const power = (owner: Owner): number => this.focus(owner, 'friend') ? FRIEND_FAM_DMG : 1;
    const famHost: Partial<ArcanaHost> = {
      hurt: (o, t, dmg, x, y, dot) => this.hurt(o, t, dmg * power(o), x, y, dot),
      aoe: (o, x, y, r, dmg, opts) => this.aoe(o, x, y, r, dmg * power(o), opts),
      shoot: (o, tex, x, y, ang, speed, dmg, scale) => this.shoot(o, tex, x, y, ang, speed, dmg * power(o), scale),
    };
    this.familiars = new ArcanaFamiliars(Object.assign(Object.create(this) as ArcanaHost, famHost));
    this.realms = new ArcanaRealms(this);
    this.spells = new ArcanaSpells(this);
  }

  // ── Host helpers ───────────────────────────────────────────────────────────

  get now(): number { return this.api.scene.time.now; }
  get groundGfx(): Phaser.GameObjects.Graphics { return this.gGround!; }
  get airGfx(): Phaser.GameObjects.Graphics { return this.gAir!; }
  get skyGfx(): Phaser.GameObjects.Graphics { return this.gSky!; }
  fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  other(owner: Owner): Owner { return owner === 'player' ? 'npc' : 'player'; }
  col(owner: Owner): ArcanaColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  school(owner: Owner): School { return SCHOOLS[this.sides[owner].sel] ?? 'fire'; }
  meditating(owner: Owner): boolean { return this.sides[owner].meditating; }

  private focus(owner: Owner, name: 'friend' | 'polymath' | 'wayfarer'): boolean {
    return this.api.hasFocus(owner, `arcana-${name}`);
  }

  /** What this Crux is worth, spending a Polymath's charge. */
  private cruxPower(owner: Owner): number {
    if (this.focus(owner, 'friend')) return FRIEND_CRUX;
    if (!this.focus(owner, 'polymath')) return 1;
    const s = this.sides[owner];
    if (!s.charged) return POLY_PLAIN;
    s.charged = false;
    if (this.simulates(owner)) {
      const f = this.fighter(owner);
      f.reduceCooldown(ARCANA_ID.spellbook, POLY_REFUND_MS);
      f.reduceCooldown(ARCANA_ID.side, POLY_REFUND_MS);
    }
    this.fx[owner].air.flash(this.fighter(owner).x, this.fighter(owner).y, 30);
    return POLY_CHARGED;
  }

  isArcana(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === ARCANA_ELEMENT_ID : this.api.npcElementId === ARCANA_ELEMENT_ID;
  }

  simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  nearestTarget(owner: Owner, x: number, y: number, within = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bd = within;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  aimPoint(owner: Owner): { x: number; y: number } {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return { x: p.worldX, y: p.worldY };
    }
    const t = this.nearestTarget(owner, f.x, f.y);
    return t ? { x: t.x, y: t.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    const p = this.aimPoint(owner);
    return Math.atan2(p.y - f.y, p.x - f.x);
  }

  clamp(x: number, y: number, pad = 24): { x: number; y: number } {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const ex = bx - ax, ey = by - ay;
    const len2 = ex * ex + ey * ey;
    const u = len2 > 0 ? Phaser.Math.Clamp(((px - ax) * ex + (py - ay) * ey) / len2, 0, 1) : 0;
    return Math.hypot(px - (ax + ex * u), py - (ay + ey * u));
  }

  projOwner(p: Phaser.GameObjects.GameObject): Owner { return (p as Projectile).isFromPlayer ? 'player' : 'npc'; }

  spend(p: Phaser.GameObjects.GameObject): void {
    const img = p as Phaser.Physics.Arcade.Image;
    img.setActive(false).setVisible(false);
    (img.body as Phaser.Physics.Arcade.Body | null)?.stop();
  }

  /** Every non-projectile Magic hit goes through here — and only on the sim that decides it. */
  splash(owner: Owner, r: number): number { return splashOf(this.fighter(owner), r); }

  hurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number, dot = false): number {
    if (!this.simulates(owner) || !this.alive(t) || dmg <= 0) return 0;
    t.lastIncomingDamage = 0;
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: this.fighter(owner), sourceX: x, sourceY: y, dot });
    return Math.max(0, t.lastIncomingDamage);
  }

  /** A blast: the foes inside (algae makes them bigger), plus the other side's familiar and plants. */
  aoe(owner: Owner, x: number, y: number, r: number, dmg: number, opts: { stunMs?: number; push?: number; dot?: boolean } = {}): void {
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - x, t.y - y);
      const br = this.bodyR(t);
      const ext = this.realms.algaeExtra(t);
      let k = 0;
      if (d <= r + br) k = ext > 0 ? 1.5 : 1;
      else if (ext > 0 && d <= r + br + ext) k = 1;
      if (k <= 0) continue;
      this.hurt(owner, t, dmg * k, x, y, opts.dot);
      if (opts.stunMs) this.stun(owner, t, opts.stunMs);
      if (opts.push) {
        const a = Math.atan2(t.y - y, t.x - x);
        this.push(t, Math.cos(a) * opts.push, Math.sin(a) * opts.push, 220);
      }
    }
    this.familiars.aoeHit(this.other(owner), x, y, r, dmg);
  }

  stun(owner: Owner, f: Fighter, ms: number): void {
    if (ms <= 0 || !this.alive(f) || f.unstoppable) return;
    if (f.netGhost) {
      if (f === this.api.npc) this.relay(owner, `arc-st:${Math.round(ms)}`);
      return;
    }
    f.applyDisarm(ms);
    f.stunnedUntil = Math.max(f.stunnedUntil, Date.now() + ms);
    this.stuns.set(f, Math.max(this.stuns.get(f) ?? 0, this.now + ms));
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
  }

  push(f: Fighter, vx: number, vy: number, ms: number): void {
    if (f.netGhost || f.unstoppable) return;
    this.pushes.set(f, { vx, vy, until: this.now + ms });
  }

  /** Move a body. `hold` also stops a bot's own velocity this step (knockbacks, carries); drifts pass false. */
  place(f: Fighter, x: number, y: number, hold = true): void {
    if (f.netGhost) return;
    const p = this.clamp(x, y);
    f.setPosition(p.x, p.y);
    if (hold && f !== this.api.player) (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
  }

  /** A real shared-group shot. Spawned on every sim (like any replayed cast); the arena decides the hit. */
  shoot(owner: Owner, tex: string, x: number, y: number, ang: number, speed: number, dmg: number, scale = 1): Projectile | null {
    const p = new Projectile(this.api.scene, x, y, tex, Math.max(1, Math.round(dmg)), owner === 'player');
    this.api.projectiles.add(p);
    p.launch(Math.cos(ang) * speed, Math.sin(ang) * speed);
    p.setRotation(ang);
    if (scale !== 1) p.setScale(scale);
    this.shots.push({ p, dieAt: this.now + SHOT_LIFE_MS });
    return p;
  }

  speedBoost(owner: Owner, ms: number): void {
    const s = this.sides[owner];
    s.speedUntil = Math.max(s.speedUntil, this.now + ms);
  }

  // ── Selection ──────────────────────────────────────────────────────────────

  /** Pick the Crux / Spellbook / familiar school. */
  setSchool(owner: Owner, i: number): void {
    const s = this.sides[owner];
    if (i < 0 || i >= SCHOOLS.length || s.sel === i) return;
    s.sel = i;
    if (this.focus(owner, 'polymath') && this.now >= s.chargeAt) {
      s.charged = true;
      s.chargeAt = this.now + POLY_EVERY_MS;
    }
    const av = this.avatar(owner);
    if (av instanceof ArcanaAvatar) { av.school = SCHOOLS[i]; av.flare = 1; }
    this.sfx(owner, 'ui-toggle-on', this.fighter(owner).x, 1.3, 0.3);
    this.relay(owner, `arc-sel:${i}`);
  }

  setSideSpell(owner: Owner, i: number): void {
    if (i < 0 || i >= SCHOOLS.length) return;
    this.sides[owner].side = i;
    this.relay(owner, `arc-rs:${i}`);
  }

  sideSchool(owner: Owner): School | null {
    const i = this.sides[owner].side;
    return i >= 0 ? SCHOOLS[i] : null;
  }

  // ── Click: Elemental Crux ──────────────────────────────────────────────────

  cruxReady(owner: Owner): boolean { return this.now >= this.sides[owner].cruxReadyAt; }

  doCrux(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.sides[owner];
    if (this.now < s.cruxReadyAt) return;
    const sc = this.school(owner);
    s.cruxReadyAt = this.now + CRUX_GAP[sc];
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const sx = f.x + Math.cos(ang) * 30, sy = f.y + Math.sin(ang) * 30;
    const fx = this.fx[owner];
    const k = this.cruxPower(owner);
    const av = this.avatar(owner);
    if (av instanceof ArcanaAvatar) av.flare = 1;
    switch (sc) {
      case 'fire':
        this.shoot(owner, 'proj-fire', sx, sy, ang, CRUX_FIRE_SPEED, CRUX_FIRE_DMG * k, k > 1 ? 1.35 : 1);
        fx.fire.muzzleFlash(sx, sy, ang, 0.8);
        this.sfx(owner, 'fireball', f.x, 1.1, 0.45);
        av?.play('punch', ang);
        break;
      case 'water': {
        const p = this.shoot(owner, 'proj-water', sx, sy, ang, CRUX_WATER_SPEED, CRUX_WATER_DMG * k);
        p?.setScale(k > 1 ? 1.2 : 0.85);
        fx.water.muzzleSpray(sx, sy, ang, 0.7);
        this.sfx(owner, 'water-jet', f.x, 1.3, 0.35);
        av?.play('punch', ang);
        break;
      }
      case 'life':
        for (const off of [-CRUX_LIFE_SPREAD, 0, CRUX_LIFE_SPREAD]) {
          const a = ang + off;
          this.shoot(owner, 'proj-life', f.x + Math.cos(a) * 30, f.y + Math.sin(a) * 30, a, CRUX_LIFE_SPEED, CRUX_LIFE_DMG * k, k > 1 ? 1.35 : 1);
          fx.life.petalMuzzle(f.x + Math.cos(a) * 30, f.y + Math.sin(a) * 30, a, 0.7);
        }
        this.sfx(owner, 'petal-burst', f.x, 1.1, 0.4);
        av?.play('sweep', ang);
        break;
      case 'air': {
        // A short knife of air: a little lunge, then the thrust.
        const lx = f.x + Math.cos(ang) * CRUX_AIR_LUNGE, ly = f.y + Math.sin(ang) * CRUX_AIR_LUNGE;
        if (owner === 'player' || this.simulates(owner)) this.place(f, lx, ly);
        const ex = f.x + Math.cos(ang) * CRUX_AIR_REACH, ey = f.y + Math.sin(ang) * CRUX_AIR_REACH;
        for (const t of this.targetsOf(owner)) {
          if (this.segDist(t.x, t.y, f.x, f.y, ex, ey) <= CRUX_AIR_HALF_W + this.bodyR(t)) this.hurt(owner, t, CRUX_AIR_DMG * k, f.x, f.y);
        }
        this.familiars.lineHit(this.other(owner), f.x, f.y, ex, ey, CRUX_AIR_HALF_W, CRUX_AIR_DMG * k);
        pierceBurst(fx.air, (c) => c, f.x, f.y, ang, CRUX_AIR_REACH, 0.2, false);
        this.sfx(owner, 'stab', f.x, 1.2, 0.45);
        av?.play('punch', ang, 220);
        break;
      }
      case 'earth':
        this.spells.cruxBash(owner, ang, CRUX_EARTH_DASH, CRUX_EARTH_DMG * k);
        av?.play('dash', ang);
        break;
    }
  }

  // ── E / R / F / Q entry points ─────────────────────────────────────────────

  doSpellbook(owner: Owner, tx: number, ty: number): void {
    if (!this.alive(this.fighter(owner))) return;
    this.spells.castSpellbook(owner, this.school(owner), tx, ty);
    const av = this.avatar(owner);
    if (av instanceof ArcanaAvatar) av.flare = 1;
    this.sfx(owner, 'spellbook', this.fighter(owner).x, 1, 0.45);
  }

  doSideSpell(owner: Owner, tx: number, ty: number): void {
    if (!this.alive(this.fighter(owner))) return;
    const sc = this.sideSchool(owner) ?? this.school(owner);
    this.spells.castSide(owner, sc, tx, ty);
    this.sfx(owner, 'incantation', this.fighter(owner).x, 1.4, 0.3);
  }

  doMeditate(owner: Owner): void {
    // A remote opponent's toggle arrives as `arc-md`; its cast replay is ignored so the two can't disagree.
    if (!this.simulates(owner) && owner === 'npc' && this.api.isOnline) return;
    this.setMeditating(owner, !this.sides[owner].meditating);
  }

  setMeditating(owner: Owner, on: boolean): void {
    const s = this.sides[owner];
    if (s.meditating === on) return;
    s.meditating = on;
    s.nextManaAt = this.now + 400;
    const f = this.fighter(owner);
    this.fx[owner].air.flash(f.x, f.y, 34);
    this.sfx(owner, on ? 'status-regen' : 'status-expire', f.x, 1, 0.4);
    this.avatar(owner)?.play('flex');
    this.relay(owner, `arc-md:${on ? 1 : 0}`);
  }

  doTeleport(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const sc = this.school(owner);
    this.realms.start(owner, sc);
    if (this.focus(owner, 'wayfarer') && this.simulates(owner)) {
      f.resetCooldown(ARCANA_ID.spellbook);
      f.resetCooldown(ARCANA_ID.side);
    }
    this.familiars.onRealm(owner, sc);
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'teleport', f.x, 0.8, 0.6);
    const c = AR.mana;
    this.api.scene.cameras.main.flash(260, (c >> 16) & 0xff, (c >> 8) & 0xff, c & 0xff);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const sh of this.shots) if (sh.p.active) sh.p.destroy();
    this.shots = [];
    this.sides = { player: makeSide(), npc: makeSide() };
    this.mana = [];
    this.pushes.clear();
    this.stuns.clear();
    this.t = 0;
    this.famHpSent = -1;
    this.familiars.reset();
    this.realms.reset();
    this.spells.reset();
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.radial?.destroy(); this.radial = null;
    this.rightWasDown = false;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.gGround, this.gAir, this.gSky]) g?.destroy();
    this.gGround = this.gAir = this.gSky = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.gGround || !this.gGround.active) this.gGround = scene.add.graphics().setDepth(3.4);
    if (!this.gAir || !this.gAir.active) this.gAir = scene.add.graphics().setDepth(6.3);
    if (!this.gSky || !this.gSky.active) this.gSky = scene.add.graphics().setDepth(9.4);
    if (this.fxScene !== scene || !this.fx) {
      this.fxScene = scene;
      const make = (o: Owner) => {
        void o;
        const id = (c: number): number => c;
        return { fire: new FireFx(scene, id), water: new WaterFx(scene, id), life: new LifeFx(scene, id), air: new AirFx(scene, id), earth: new EarthFx(scene, id) };
      };
      this.fx = { player: make('player'), npc: make('npc') };
    }
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    const av = makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new ArcanaAvatar(this.api.scene, this.col(owner));
    if (av instanceof ArcanaAvatar) av.school = this.school(owner);
    return av;
  }

  private ensureAvatars(): void {
    if (this.isArcana('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isArcana('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isArcana('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isArcana('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isArcana('player') || this.isArcana('npc')) return false;
    if (this.shots.length || this.mana.length || this.realms.busy || this.familiars.busy || this.spells.busy) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return true;
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.gGround) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    this.gGround!.clear();
    this.gAir!.clear();
    this.gSky!.clear();
    const now = this.now;
    // Kit pushes and the bodies they move.
    for (const [f, p] of this.pushes) {
      if (now >= p.until || !this.alive(f)) { this.pushes.delete(f); continue; }
      this.place(f, f.x + p.vx * dt, f.y + p.vy * dt);
    }
    for (const [f, until] of this.stuns) {
      if (now >= until || !f.active) { this.stuns.delete(f); continue; }
      if (f !== this.api.player) (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const sh = this.shots[i];
      if (!sh.p.active || !sh.p.scene) { this.shots.splice(i, 1); continue; }
      if (now >= sh.dieAt) { sh.p.destroy(); this.shots.splice(i, 1); }
    }
    for (const o of BOTH) if (!this.isArcana(o) && this.sides[o].meditating) this.sides[o].meditating = false;
    this.realms.update(dt);
    this.spells.update(dt);
    this.familiars.update(dt, delta);
    this.updateMana(dt);
    this.syncFamiliarHp();
    this.realms.draw();
    this.spells.draw();
    this.familiars.draw();
    this.drawMana();
    this.updateAvatars(delta);
  }

  private updateMana(dt: number): void {
    const now = this.now;
    const b = this.api.bounds;
    for (const owner of BOTH) {
      const s = this.sides[owner];
      if (!s.meditating || !this.isArcana(owner)) continue;
      if (now >= s.nextManaAt && this.mana.filter((m) => m.owner === owner).length < MANA_MAX) {
        s.nextManaAt = now + MANA_EVERY_MS;
        // In from a side of the arena, drifting toward its middle.
        const left = Math.random() < 0.5;
        const x = left ? b.left + 6 : b.right - 6;
        const y = b.top + 30 + Math.random() * (b.height - 60);
        const a = Math.atan2(b.centerY + (Math.random() - 0.5) * b.height * 0.5 - y, b.centerX - x);
        this.mana.push({ owner, x, y, vx: Math.cos(a) * MANA_SPEED, vy: Math.sin(a) * MANA_SPEED, born: now, seed: Math.random() * 10 });
      }
    }
    for (let i = this.mana.length - 1; i >= 0; i--) {
      const m = this.mana[i];
      const f = this.fighter(m.owner);
      m.x += m.vx * dt + Math.sin(this.t * 2 + m.seed) * 12 * dt;
      m.y += m.vy * dt + Math.cos(this.t * 1.7 + m.seed) * 12 * dt;
      if (now - m.born > MANA_LIFE_MS || !this.isArcana(m.owner)) { this.mana.splice(i, 1); continue; }
      if (this.alive(f) && Math.hypot(f.x - m.x, f.y - m.y) < MANA_CATCH_R + this.bodyR(f) * 0.5) {
        this.mana.splice(i, 1);
        if (this.simulates(m.owner)) f.reduceCooldowns(MANA_CD_MS);
        this.familiars.shortenWisp(m.owner, MANA_WISP_MS);
        this.fx[m.owner].life.healBloom(m.x, m.y, 18, 6, AR.mana);
        this.sfx(m.owner, 'sparkle', m.x, 1.3 + Math.random() * 0.2, 0.35);
      }
    }
  }

  private drawMana(): void {
    const g = this.gAir!;
    const now = this.now;
    for (const m of this.mana) {
      const k = Math.min(1, (now - m.born) / 300) * Math.min(1, (MANA_LIFE_MS - (now - m.born)) / 600);
      drawManaOrb(g, this.col(m.owner), m.x, m.y, this.t, m.seed, k);
    }
    // Polymath: a charged Crux circles its caster.
    for (const o of BOTH) {
      const f = this.fighter(o);
      if (!this.sides[o].charged || !this.isArcana(o) || !this.alive(f) || f.forceInvisible) continue;
      drawManaOrb(g, this.col(o), f.x + Math.cos(this.t * 5) * 34, f.y + Math.sin(this.t * 5) * 34, this.t, 0, 1);
    }
  }

  /** Online: the owner's sim is the familiar's truth; send its HP when it moves. */
  private syncFamiliarHp(): void {
    if (!this.api.isOnline || this.api.isInvasion || !this.isArcana('player')) return;
    const hp = Math.round(this.familiars.hpOf('player'));
    if (hp === this.famHpSent || this.now - this.famHpSentAt < 250) return;
    this.famHpSent = hp;
    this.famHpSentAt = this.now;
    this.api.broadcast(`arc-fh:${hp}`);
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { const g = f as Fighter | null; av.update(delta, g?.x ?? 0, g?.y ?? 0, 0); continue; }
      const ang = this.spells.beamAngle(owner) ?? this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(false);
      if (av instanceof ArcanaAvatar) {
        av.school = this.school(owner);
        av.calm += ((this.sides[owner].meditating ? 1 : 0) - av.calm) * Math.min(1, delta / 300);
      }
      av.setHold(this.spells.holdOf(owner), ang);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isArcana('player')) return;
    const p = this.api.player;
    const s = this.sides.player;
    if (!this.radial) this.radial = new ArcanaRadial(this.api.scene);
    const radial = this.radial;
    const right = pointer.rightButtonDown();
    const rightPressed = right && !this.rightWasDown;
    const rightReleased = !right && this.rightWasDown;
    this.rightWasDown = right;
    if (!this.alive(p)) { radial.close(); return; }
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const mx = pointer.worldX, my = pointer.worldY;

    // The circle menus.
    if (rightPressed && !radial.isOpen) radial.open('crux', mx, my, time);
    if (radial.isOpen) {
      radial.update(mx, my, time, this.api.scene.game.loop.delta, radial.mode === 'side' ? s.side : s.sel);
      if (radial.mode === 'crux' && (rightReleased || (radial.sticky && pointer.leftButtonDown()))) {
        const i = radial.pick();
        if (i >= 0) this.setSchool('player', i);
      }
    }

    // R: tap to cast the picked Side-Spell (the first tap opens its menu); hold to re-pick.
    if (rKey.isDown && !s.rHeld) { s.rHeld = true; s.rDownAt = time; }
    if (s.rHeld && rKey.isDown && !radial.isOpen && time - s.rDownAt > 300) radial.open('side', mx, my, time);
    if (s.rHeld && !rKey.isDown) {
      s.rHeld = false;
      if (radial.mode === 'side' && !radial.sticky) {
        const i = radial.pick();
        if (i >= 0) this.setSideSpell('player', i);
      } else if (radial.mode === 'side' && radial.sticky) {
        const i = radial.pick();
        if (i >= 0) this.setSideSpell('player', i);
      } else if (s.side < 0) {
        radial.open('side', mx, my, time, true);
      } else if (this.spells.beamOnFamiliar('player')) {
        this.spells.recastBeam('player');
      } else {
        p.castAbility(ARCANA_ID.side, ctx());
      }
    }
    if (radial.mode === 'side' && radial.sticky && pointer.leftButtonDown()) {
      const i = radial.pick();
      if (i >= 0) this.setSideSpell('player', i);
      s.cruxReadyAt = Math.max(s.cruxReadyAt, this.now + 200);
    }

    if (!radial.isOpen && pointer.leftButtonDown() && this.cruxReady('player') && p.getCooldownRatio(ARCANA_ID.crux) >= 1) {
      p.castAbility(ARCANA_ID.crux, ctx());
    }
    if (just(eKey)) {
      if (this.spells.beamLive('player')) this.spells.recastBeam('player');
      else p.castAbility(ARCANA_ID.spellbook, ctx());
    }
    if (just(fKey)) p.castAbility(ARCANA_ID.meditate, ctx());
    if (just(qKey)) p.castAbility(ARCANA_ID.teleport, ctx());
  }

  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  private speedMult(owner: Owner): number {
    if (!this.isArcana(owner)) return 1;
    let m = this.now < this.sides[owner].speedUntil ? 1.45 : 1;
    if (this.spells.waterCharging(owner)) m *= 0.5;
    return m;
  }

  getBarRatio(abilityId: string): number | null {
    if (abilityId !== ARCANA_ID.crux || !this.isArcana('player')) return null;
    const s = this.sides.player;
    const gap = CRUX_GAP[this.school('player')];
    if (this.now >= s.cruxReadyAt) return null;
    return 1 - (s.cruxReadyAt - this.now) / gap;
  }

  isPlayerControlLost(): boolean {
    const me = this.api.player;
    if (!me) return false;
    if ((this.stuns.get(me) ?? 0) > this.now) return true;
    if (this.realms.holds(me) || this.spells.holds(me)) return true;
    return this.spells.dashing('player');
  }

  locksNpc(time: number): boolean {
    void time;
    const n = this.api.npc;
    if (!n || this.api.isOnline) return false;
    return this.realms.holds(n) || this.spells.holds(n) || (this.isArcana('npc') && this.spells.dashing('npc'));
  }

  /** A bot fighting Magic sometimes turns on the familiar when it is the closer threat. */
  npcObjective(): { x: number; y: number } | null {
    if (!this.isArcana('player') || this.isArcana('npc') || this.api.isOnline || this.api.isInvasion) return null;
    const n = this.api.npc;
    if (!this.alive(n)) return null;
    const fam = this.familiars.bodyOf('player');
    if (!fam) return null;
    const window = Math.floor(this.now / 2500) % 3 === 0;
    if (!window) return null;
    const p = this.api.player;
    const df = Math.hypot(fam.x - n.x, fam.y - n.y);
    const dp = Math.hypot(p.x - n.x, p.y - n.y);
    return df < 260 && dp > df + 140 ? { x: fam.x, y: fam.y } : null;
  }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    if (this.idle()) return;
    this.familiars.aoeHit(this.other(attacker), x, y, radius, damage);
    // Algae: a soaked foe is a bigger target for every blast.
    if (!this.simulates(attacker)) return;
    for (const t of this.targetsOf(attacker)) {
      const ext = this.realms.algaeExtra(t);
      if (ext <= 0) continue;
      const d = Math.hypot(t.x - x, t.y - y);
      const br = this.bodyR(t);
      if (d <= radius + br) this.hurt(attacker, t, damage * 0.5, x, y);
      else if (d <= radius + br + ext) this.hurt(attacker, t, damage, x, y);
    }
  }

  blocksProjectile(proj: Projectile): boolean {
    if (this.idle()) return false;
    return this.spells.shieldCatch(proj);
  }

  replayNet(id: string): boolean {
    if (!id.startsWith('arc-')) return false;
    const [head, a] = id.split(':');
    const v = Number(a);
    const me = this.api.player;
    switch (head) {
      case 'arc-sel': if (Number.isFinite(v)) this.setSchool('npc', v); break;
      case 'arc-rs': if (Number.isFinite(v)) this.sides.npc.side = v; break;
      case 'arc-md': this.setMeditating('npc', v === 1); break;
      case 'arc-sw': this.spells.recastBeam('npc', true); break;
      case 'arc-st': if (Number.isFinite(v) && this.alive(me)) this.stun('npc', me, v); break;
      case 'arc-fd': if (Number.isFinite(v)) this.familiars.damage('player', v, me.x, me.y, true); break;
      case 'arc-fh': if (Number.isFinite(v)) this.familiars.setHp('npc', v); break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), each an owner-side read checked before the rotation:
  //   School ↔ familiar: the school is the familiar's form too, so the bot re-picks to fit the fight
  //     (`botSchool`): Life when the familiar needs healing, Earth under fire / up close, Air to chase,
  //     Water at range, Fire as the default brawler.
  //   Rescue Beam → familiar: heal a hurt familiar on the beam (`beamHealsFamiliar`), and swap places
  //     with it to escape when the bot is hurt and the familiar stands far from the target (`swapValue`).
  //   Earth Spellbook near the familiar shields both (`familiarNear`).
  //   Meditate while the familiar is a wisp: mana trims the wisp time (`meditateValue`).
  //   Teleportation timed to the familiar: the realm locks the familiar's form, so it goes up when the
  //     familiar is alive and its own ultimate is ready (`realmValue`) — the volcano erupts, the
  //     piranhas come, the jungle makes it invincible, the beyblade merges with the tornado.

  /** The school the situation calls for. Side-effect free. */
  botSchool(owner: Owner, t: Fighter, dist: number): number {
    const fam = this.familiars.state(owner);
    if (this.realms.realmOf(owner)) return SCHOOLS.indexOf(this.realms.realmOf(owner)!);
    if (fam && !this.familiars.isWisp(owner) && fam.hp < 55) return SCHOOLS.indexOf('life');
    if (this.incomingShots(owner) >= 2 || dist < 110) return SCHOOLS.indexOf('earth');
    if (dist > 420) return SCHOOLS.indexOf('water');
    if (t.hp / Math.max(1, t.maxHp) < 0.35) return SCHOOLS.indexOf('air');
    return SCHOOLS.indexOf('fire');
  }

  /** Enemy shots flying at `owner` within 260. Side-effect free. */
  incomingShots(owner: Owner): number {
    const f = this.fighter(owner);
    let n = 0;
    for (const o of this.api.projectiles.getChildren()) {
      const p = o as Projectile;
      if (!p.active || this.projOwner(p) === owner) continue;
      const body = p.body as Phaser.Physics.Arcade.Body | null;
      if (!body) continue;
      const dx = f.x - p.x, dy = f.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 260) continue;
      if ((body.velocity.x * dx + body.velocity.y * dy) > 0) n++;
    }
    return n;
  }

  /** Whether the familiar is close enough to share Earth's shields. Side-effect free. */
  familiarNear(owner: Owner): boolean {
    const b = this.familiars.bodyOf(owner);
    const f = this.fighter(owner);
    return !!b && Math.hypot(b.x - f.x, b.y - f.y) < 170;
  }

  meditateValue(owner: Owner, dist: number): boolean {
    return this.familiars.isWisp(owner) && dist > 300;
  }

  realmValue(owner: Owner, dist: number): boolean {
    return this.familiars.ultReady(owner) && !this.familiars.isWisp(owner) && dist < 450 && !this.realms.realmOf(owner);
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const self = b.self;
    const s = this.sides.npc;
    const bounds = this.api.bounds;

    // Meditation first: turn it off when the familiar is back or the target closes in.
    if (s.meditating && (!this.familiars.isWisp('npc') || b.dist < 220)) {
      const c = cast(ARCANA_ID.meditate);
      if (c) return c;
    }
    if (!s.meditating && this.meditateValue('npc', b.dist) && !b.skipSpecials) {
      const c = cast(ARCANA_ID.meditate);
      if (c) return c;
    }

    // Rescue Beam is running: swap out when hurt and the familiar is far from the target.
    if (this.spells.beamLive('npc')) {
      if (this.spells.beamOnFamiliar('npc') && b.hpRatio < 0.4) {
        const fam = this.familiars.bodyOf('npc');
        if (fam && Math.hypot(fam.x - t.x, fam.y - t.y) > b.dist + 80) this.spells.recastBeam('npc');
      }
      return null;
    }

    // School to fit the fight.
    if (this.now >= s.botSwapAt) {
      let want = this.botSchool('npc', t, b.dist);
      // Polymath: trade between Fire and Water at range for the charge.
      if (want === s.sel && b.dist >= 110 && this.now >= s.chargeAt && this.focus('npc', 'polymath') && !this.realms.realmOf('npc')) {
        want = SCHOOLS.indexOf(this.school('npc') === 'fire' ? 'water' : 'fire');
      }
      if (want !== s.sel) { this.setSchool('npc', want); s.botSwapAt = this.now + BOT_SWAP_MS; }
    }
    if (s.side < 0) this.setSideSpell('npc', Math.floor(Math.random() * 5));

    if (!b.skipSpecials) {
      // Teleportation timed to the familiar's ultimate.
      if (this.realmValue('npc', b.dist) && this.school('npc') !== 'earth') {
        const c = cast(ARCANA_ID.teleport);
        if (c) return c;
      }
      const sc = this.school('npc');
      const fam = this.familiars.bodyOf('npc');
      // Rescue Beam onto a hurt familiar.
      if (sc === 'life' && fam && this.familiars.state('npc')!.hp < 60 && Math.hypot(fam.x - self.x, fam.y - self.y) < 400) {
        const c = cast(ARCANA_ID.spellbook, fam.x, fam.y);
        if (c) return c;
      }
      // Earth Spellbook with the familiar close (both get shields), or under fire.
      if (sc === 'earth' && (this.familiarNear('npc') || this.incomingShots('npc') >= 2)) {
        const c = cast(ARCANA_ID.spellbook);
        if (c) return c;
      }
      if (sc === 'fire' && b.dist < 260 && !this.spells.familiarInPath('npc', t.x, t.y)) {
        const c = cast(ARCANA_ID.spellbook, t.x, t.y);
        if (c) return c;
      }
      if ((sc === 'water' && b.dist < 300) || (sc === 'air' && b.dist < 420)) {
        const c = cast(ARCANA_ID.spellbook, b.aimX, b.aimY);
        if (c) return c;
      }
      // Side-Spell: the picked Spellbook spell, small — same reads as the Spellbook, shorter reach.
      const side = this.sideSchool('npc');
      if (side === 'life') {
        if (fam && this.familiars.state('npc')!.hp < 80 && Math.hypot(fam.x - self.x, fam.y - self.y) < 300) {
          const c = cast(ARCANA_ID.side, fam.x, fam.y);
          if (c) return c;
        }
      } else if (side === 'earth') {
        if (this.familiarNear('npc') || this.incomingShots('npc') >= 1) {
          const c = cast(ARCANA_ID.side);
          if (c) return c;
        }
      } else if (side === 'fire') {
        if (b.dist < 170 && !this.spells.familiarInPath('npc', t.x, t.y)) {
          const c = cast(ARCANA_ID.side, t.x, t.y);
          if (c) return c;
        }
      } else if ((side === 'water' && b.dist < 220) || (side === 'air' && b.dist < 300)) {
        const c = cast(ARCANA_ID.side, b.aimX, b.aimY);
        if (c) return c;
      }
    }

    // The Crux.
    let shot: string | null = null;
    const sc = this.school('npc');
    const reach = sc === 'air' ? CRUX_AIR_REACH + 20 : sc === 'earth' ? CRUX_EARTH_DASH + 40 : 560;
    if (b.dist < reach && this.cruxReady('npc')) shot = cast(ARCANA_ID.crux, b.aimX, b.aimY);

    // Spacing: melee schools close in, the rest keep a caster's distance.
    const want = sc === 'air' || sc === 'earth' ? 60 : 280;
    if (b.dist < want - 90) {
      const away = Math.atan2(self.y - t.y, self.x - t.x);
      const gx = Phaser.Math.Clamp(self.x + Math.cos(away) * 150, bounds.left + 40, bounds.right - 40);
      const gy = Phaser.Math.Clamp(self.y + Math.sin(away) * 150, bounds.top + 40, bounds.bottom - 40);
      b.moveToward(gx, gy, 10);
    } else if (b.dist > want + 160) {
      b.moveToward(t.x, t.y, want);
    }
    return shot;
  }
}
