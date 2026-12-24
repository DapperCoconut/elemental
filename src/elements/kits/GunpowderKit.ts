import Phaser from 'phaser';
import { splashOf, type Fighter } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import { GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { gunpowderElement } from '../gunpowder';
import { GUNPOWDER, GunpowderAvatar, GunpowderFx } from './GunpowderVisuals';
import {
  drawAimGhost, drawCannon, drawMortar, drawMortarMark, drawMusketBall, drawPowderCoat, drawPowderSoldier,
  drawRoundshot, drawSelfDestruct, drawShell, drawStunStars,
} from './GunpowderArmyVisuals';

const BOTH: Owner[] = ['player', 'npc'];
type ColorFn = (base: number) => number;

export const GUNPOWDER_ELEMENT_ID = 'gunpowder';
export const GUNPOWDER_ID = {
  click: 'gunpowder-fire',
  e: 'gunpowder-powder-slam',
  r: 'gunpowder-mortar-battery',
  f: 'gunpowder-cannon-barrage',
  q: 'gunpowder-fire-at-will',
};

/** What `ArenaScene.registerKits()` lays on top of the shared adapter for this kit. */
export interface GunpowderExtras {
  /** Gunpowder Mastery is on for the player (Fireworks passive). */
  masteryOn(): boolean;
  /** …for the opponent (a Nightmare bot, or the remote player online). */
  npcMasteryOn(): boolean;
  addMasteryStat(key: string, amount: number): void;
}

// ── Passive: Self-Destruct ────────────────────────────────────────────────────
const SD_FUSE_MS = 1600;
const SD_RADIUS = 190;
const SD_DMG = 50;

// ── Click: Fire! / bayonet ────────────────────────────────────────────────────
const SHOT_DMG = 30;
const SHOT_SPEED = 1150;
const SHOT_R = 7;
const RELOAD_MS = 5000;
const THRUST_CD = 450;
const THRUST_DMG = 12;
const THRUST_REACH = 64;
const THRUST_ARC = 0.75;
const THRUST_DELAY = 700;
const THRUST_SHOW_MS = 220;

// ── E: Powder Slam ────────────────────────────────────────────────────────────
const SLAM_MS = 170;
const SLAM_SPEED = 560;
const SLAM_REACH = 30;
const SLAM_DMG = 8;
const STUN_MS = 1500;
const POWDER_MS = 6000;
const POWDER_BURST_DMG = 18;
const POWDER_BURST_R = 140;
const POWDER_ICD = 700;
/** A drop smaller than this is a tick (a burn, a bleed), not an attack. */
const POWDER_MIN_HIT = 3;
const WALL_PAD = 4;
const WALL_DMG = 14;
const WALL_R = 90;
const RECOIL_SPEED = 760;
const RECOIL_MS = 300;

// ── R: Mortar Battery ─────────────────────────────────────────────────────────
const MORTAR_MAX = 3;
const MORTAR_FIRST_MS = 900;
const MORTAR_PERIOD = 8000;
const SHELL_FLIGHT_MS = 1100;
const SHELL_PEAK = 170;
const SHELL_R = 80;
const SHELL_DMG = 22;
const HOLD_MS = 320;
const REAIM_CD = 16000;

// ── F: Cannon Barrage ─────────────────────────────────────────────────────────
const CANNON_TURN = 4.2;
const CANNON_FADE_MS = 3000;
const CANNON_AUTO_MS = 10000;
const ROUND_SPEED = 820;
const ROUND_R = 10;
const ROUND_DMG = 34;
const KNOCK_SPEED = 520;
const KNOCK_MS = 220;

// ── Q: Fire at Will! ──────────────────────────────────────────────────────────
const FORM_MS = 800;
const VOLLEY_MS = 1300;
const SOLDIER_DMG = 10;
const SOLDIER_SPEED = 1000;
const SOLDIER_SPREAD = 0.12;
const SOLDIER_FUSE_MS = 3000;
const SOLDIER_BOOM_DMG = 16;
const SOLDIER_BOOM_R = 70;
/** A replica squad that never hears its volley fires anyway this long after it was due. */
const VOLLEY_GRACE_MS = 1200;

// ── Mastery: Fireworks (passive, unchanged from the old kit) ──────────────────
// ── Focuses ──────────────────────────────────────────────────────────
/** Fusilier: the musket, reloaded fast. */
const FUSILIER_RELOAD_MS = 3200;
const FUSILIER_SHOT_DMG = 36;
const FUSILIER_THRUST_DMG = 7;
/** Bombardier: a bigger battery on a shorter cycle. */
const BOMBARDIER_MORTARS = 5;
const BOMBARDIER_PERIOD = 6500;
const BOMBARDIER_SHOT_DMG = 20;
/** Grenadier: powder and the bayonet. */
const GRENADIER_THRUST_DMG = 18;
const GRENADIER_BURST_DMG = 24;
const GRENADIER_POWDER_MS = 9000;
const GRENADIER_RELOAD_MS = 7000;

const FIREWORK_PLANT_CD_MS = 500;
const FIREWORK_FUSE_MS = 1000;
const FIREWORK_MIN_GAP = 48;
const FIREWORK_WALL_PAD = 6;
const FIREWORK_SPEED = 780;
const FIREWORK_HIT_RADIUS = 14;
const FIREWORK_DAMAGE = 10;
const FIREWORK_AOE_DAMAGE = 10;
const FIREWORK_AOE_RADIUS = 74;
const FIREWORK_SHELL_COLORS = [0xff5577, 0x55ddff, 0xffdd44, 0x99ff66, 0xcc44ff];

type WallSide = 'left' | 'right' | 'top' | 'bottom';

interface Pt { x: number; y: number }
interface Ball {
  owner: Owner; kind: 'musket' | 'soldier' | 'round';
  x: number; y: number; vx: number; vy: number; r: number; dmg: number;
  hit: Set<Fighter>; live: boolean; born: number;
}
interface Mortar { owner: Owner; x: number; y: number; tx: number; ty: number; nextAt: number; firedAt: number; seed: number }
interface Shell { owner: Owner; sx: number; sy: number; tx: number; ty: number; born: number; live: boolean; mult?: number }
interface Cannon { owner: Owner; x: number; y: number; ang: number; born: number; firedAt: number | null; litUntil: number }
interface Soldier { x: number; y: number; seed: number; aim: number; gunner: boolean }
interface Squad {
  owner: Owner; born: number; volleyAt: number; aimX: number; aimY: number;
  firedAt: number | null; soldiers: Soldier[]; live: boolean;
}
interface Powder { owner: Owner; until: number; lastHp: number; nextBurstAt: number }
interface Yank { vx: number; vy: number; until: number }
interface Firework {
  owner: Owner; x: number; y: number; dx: number; dy: number; launchAt: number; launched: boolean;
  px: number; py: number; color: number; live: boolean;
}
interface Lunge { ang: number; until: number; hit: Set<Fighter> }
interface Side {
  reloadUntil: number;
  lastShotAt: number;
  thrustReadyAt: number;
  thrustUntil: number;
  slamShowUntil: number;
  lunge: Lunge | null;
  recoil: Yank | null;
  sd: { start: number; until: number } | null;
  sdDone: boolean;
  cannon: Cannon | null;
  squad: Squad | null;
  reaimLockUntil: number;
  rDownAt: number | null;
  reaiming: boolean;
  ptrWasDown: boolean;
  lastPlantAt: number;
}
function makeSide(): Side {
  return {
    reloadUntil: 0, lastShotAt: -99999, thrustReadyAt: 0, thrustUntil: 0, slamShowUntil: 0, lunge: null, recoil: null,
    sd: null, sdDone: false, cannon: null, squad: null, reaimLockUntil: 0, rDownAt: null, reaiming: false,
    ptrWasDown: false, lastPlantAt: -99999,
  };
}
interface Fx { kind: 'thrust' | 'slam'; owner: Owner; x: number; y: number; ang: number; born: number; ms: number }

/**
 * Gunpowder (element id `gunpowder`) — a Napoleonic line infantryman. Revamped 2026-12-14 onto
 * the kit registry; the old arsenal/BlunderBlast kit and its upgrades are gone.
 *
 * - Self-Destruct (passive, `Fighter.deathDefier`): death lights a 1.6s fuse instead. The body
 *   glows, cannot move or cast, then blows up (190px, 50 dmg). If that kills the enemy the match
 *   is won; otherwise the Gunpowder dies anyway.
 * - Click, Fire!: one piercing musket ball, then a 5s reload (the rig really reloads: prime,
 *   cartridge, ramrod, shoulder). Clicking while reloading thrusts the bayonet and sets it back.
 * - E, Powder Slam: a butt-stroke lunge that stuns and powders. Powder explodes off any later hit
 *   (the hp drop is read per frame, so every source counts). A wall turns the slam into a blast
 *   that launches the caster backwards.
 * - R, Mortar Battery: up to 3 permanent mortars on 8s cycles; hold R to re-aim all of them.
 * - F, Cannon Barrage: a field gun that tracks the cursor; F again fires a piercing roundshot.
 * - Q, Fire at Will!: 8 powder soldiers volley at the cursor, then explode. One mans the cannon.
 * - Mastery passive Fireworks (wall-scrape rockets) is carried over unchanged.
 *
 * Online: the Gunpowder's own sim decides every hit (`simulates`); the casts replay through the
 * normal cast relay, and the rest rides `gpx-` pseudo-casts: `wb:x:y` (wall blast), `ra:x:y`
 * (re-aim), `cf:ang` (cannon fires), `qv:x:y` (volley), `sd:x:y` / `sdx:x:y` (Self-Destruct lit /
 * blown), `pb:x:y` (a powder burst), `fw:x:y:side` (a firework planted), and three applied by the
 * victim's own sim to its own body: `st:ms` (stun), `kb:vx:vy:ms` (knockback), `pw:ms` (powder).
 */
export class GunpowderKit implements KitModule {
  readonly id = GUNPOWDER_ELEMENT_ID;
  private api: KitArenaApi & GunpowderExtras;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;
  private fxBy: Record<Owner, GunpowderFx | null> = { player: null, npc: null };

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private bodyGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private uiGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private balls: Ball[] = [];
  private mortars: Mortar[] = [];
  private shells: Shell[] = [];
  private fireworks: Firework[] = [];
  private fx: Fx[] = [];
  private powders = new Map<Fighter, Powder>();
  private stuns = new Map<Fighter, { until: number; by: Owner }>();
  private yanks = new Map<Fighter, Yank>();
  private defiers = new Map<Fighter, () => boolean>();
  private barsMode = '';
  private t = 0;

  constructor(api: KitArenaApi & GunpowderExtras) {
    this.api = api;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private focus(owner: Owner, name: 'fusilier' | 'bombardier' | 'grenadier'): boolean {
    return this.api.hasFocus(owner, `gunpowder-${name}`);
  }
  private reloadMs(owner: Owner): number {
    return this.focus(owner, 'fusilier') ? FUSILIER_RELOAD_MS : this.focus(owner, 'grenadier') ? GRENADIER_RELOAD_MS : RELOAD_MS;
  }
  private shotDmg(owner: Owner): number {
    return this.focus(owner, 'fusilier') ? FUSILIER_SHOT_DMG : this.focus(owner, 'bombardier') ? BOMBARDIER_SHOT_DMG : SHOT_DMG;
  }
  private thrustDmg(owner: Owner): number {
    return this.focus(owner, 'fusilier') ? FUSILIER_THRUST_DMG : this.focus(owner, 'grenadier') ? GRENADIER_THRUST_DMG : THRUST_DMG;
  }
  private mortarMax(owner: Owner): number {
    return this.focus(owner, 'bombardier') ? BOMBARDIER_MORTARS : this.focus(owner, 'fusilier') ? 1 : MORTAR_MAX;
  }
  private mortarPeriod(owner: Owner): number { return this.focus(owner, 'bombardier') ? BOMBARDIER_PERIOD : MORTAR_PERIOD; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private ma(a: number): number { return Math.PI - a; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }

  private isGP(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === GUNPOWDER_ELEMENT_ID : this.api.npcElementId === GUNPOWDER_ELEMENT_ID;
  }

  /** This sim decides `owner`'s hits: always our own; the npc's only when it is a local bot. */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private gfx(owner: Owner): GunpowderFx {
    let fx = this.fxBy[owner];
    if (!fx) { fx = new GunpowderFx(this.api.scene, this.col(owner)); this.fxBy[owner] = fx; }
    return fx;
  }

  private col(owner: Owner): ColorFn { return (base) => this.api.color(owner, base); }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private shake(owner: Owner, ms: number, k: number): void {
    if (owner === 'player' || !this.api.isInvasion) this.api.scene.cameras.main.shake(ms, k);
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

  private segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const u = l2 > 0 ? Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
    return Math.hypot(px - (ax + dx * u), py - (ay + dy * u));
  }

  private angDiff(a: number, b: number): number {
    let d = a - b;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    return d;
  }

  private stat(owner: Owner, key: string, n = 1): void {
    if (owner === 'player' && this.isGP('player')) this.api.addMasteryStat(key, n);
  }

  // ── Damage, stun, knockback, powder ────────────────────────────────────────

  /** Every hit the Gunpowder's own sim decides. Returns what landed. */
  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, aoe = false): number {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return 0;
    t.lastDamageOwner = owner;
    t.lastIncomingDamage = 0;
    t.takeDamage(Math.max(1, Math.round(base)), { source: this.fighter(owner), sourceX: x, sourceY: y, aoe });
    return Math.max(0, t.lastIncomingDamage);
  }

  /** `r` as the owner's splash radius makes it. `blast` and the art both take the scaled value. */
  private splash(owner: Owner, r: number): number { return splashOf(this.fighter(owner), r); }

  /** Blast every foe of `owner` within `r` of (x, y). Returns the bodies it reached. */
  private blast(owner: Owner, x: number, y: number, r: number, dmg: number, except?: Fighter): Fighter[] {
    const hit: Fighter[] = [];
    if (!this.simulates(owner)) return hit;
    for (const t of this.targetsOf(owner)) {
      if (t === except) continue;
      if (Math.hypot(t.x - x, t.y - y) > r + this.bodyR(t) * 0.5) continue;
      this.hurt(owner, t, dmg, x, y, true);
      hit.push(t);
    }
    this.api.notifyAoe(x, y, r, owner, dmg);
    return hit;
  }

  private stun(f: Fighter, ms: number, by: Owner): void {
    if (ms <= 0 || f.unstoppable) return;
    if (f.netGhost) {
      if (by === 'player' && f === this.api.npc) this.send(`gpx-st:${Math.round(ms)}`);
      return;
    }
    f.applyDisarm(ms);
    f.stunnedUntil = Math.max(f.stunnedUntil, Date.now() + ms);
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
    const cur = this.stuns.get(f);
    this.stuns.set(f, { until: Math.max(cur?.until ?? 0, this.now + ms), by });
  }

  private knock(f: Fighter, vx: number, vy: number, ms: number, by: Owner): void {
    if (f.unstoppable) return;
    if (f.netGhost) {
      if (by === 'player' && f === this.api.npc) this.send(`gpx-kb:${Math.round(-vx)}:${Math.round(vy)}:${Math.round(ms)}`);
      return;
    }
    this.yanks.set(f, { vx, vy, until: this.now + ms });
  }

  private powder(f: Fighter, by: Owner, ms = this.focus(by, 'grenadier') ? GRENADIER_POWDER_MS : POWDER_MS): void {
    if (!this.alive(f)) return;
    const cur = this.powders.get(f);
    this.powders.set(f, {
      owner: by, until: this.now + ms, lastHp: f.hp, nextBurstAt: cur?.nextBurstAt ?? this.now,
    });
    if (f.netGhost && by === 'player' && f === this.api.npc) this.send(`gpx-pw:${Math.round(ms)}`);
  }

  isPowdered(f: Fighter, by?: Owner): boolean {
    const p = this.powders.get(f);
    return !!p && this.now < p.until && (!by || p.owner === by);
  }

  private isStunned(f: Fighter): boolean {
    const s = this.stuns.get(f);
    return (!!s && this.now < s.until) || f.earthStunnedUntil > this.now || f.stunnedUntil > Date.now();
  }

  /** Powder goes off whenever its body takes a real hit (read as an hp drop, so every source counts). */
  private tickPowder(): void {
    const now = this.now;
    for (const [f, p] of this.powders) {
      if (!this.alive(f) || now >= p.until) { this.powders.delete(f); continue; }
      if (this.simulates(p.owner) && f.hp < p.lastHp - POWDER_MIN_HIT + 0.001 && now >= p.nextBurstAt) {
        p.nextBurstAt = now + POWDER_ICD;
        this.powderBurst(p.owner, f.x, f.y);
        this.stat(p.owner, 'powderBursts');
      }
      p.lastHp = f.hp;
    }
  }

  private powderBurst(owner: Owner, x: number, y: number, relay = true): void {
    this.blast(owner, x, y, this.splash(owner, POWDER_BURST_R), this.focus(owner, 'grenadier') ? GRENADIER_BURST_DMG : POWDER_BURST_DMG);
    this.gfx(owner).boom(x, y, this.splash(owner, POWDER_BURST_R) * 0.8, { color: GUNPOWDER.flame, petals: 14, shrapnel: 10, smoke: 6 });
    this.sfx(owner, 'explosion-medium', x, 1.05, 0.7);
    this.shake(owner, 160, 0.006);
    if (relay && owner === 'player') this.send(`gpx-pb:${Math.round(this.mx(x))}:${Math.round(y)}`);
  }

  private tickStuns(): void {
    const now = this.now;
    for (const [f, s] of this.stuns) if (!f.active || now >= s.until) this.stuns.delete(f);
  }

  private tickYanks(dt: number): void {
    const now = this.now;
    for (const [f, y] of this.yanks) {
      if (!f.active || now >= y.until) { this.yanks.delete(f); continue; }
      if (f === this.api.player) continue; // the player's is a ridden velocity
      const r = this.bodyR(f);
      const p = this.clamp(f.x + y.vx * dt, f.y + y.vy * dt, r);
      f.setPosition(p.x, p.y);
    }
  }

  // ── Passive: Self-Destruct ─────────────────────────────────────────────────

  private defierFor(f: Fighter, owner: Owner): () => boolean {
    let d = this.defiers.get(f);
    if (!d) {
      d = () => {
        const s = this.side(owner);
        if (!this.isGP(owner) || this.fighter(owner) !== f || s.sdDone) return false;
        f.hp = 1;
        if (!s.sd) this.lightFuse(owner);
        return true;
      };
      this.defiers.set(f, d);
    }
    return d;
  }

  private installDefiers(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!f) continue;
      const mine = this.defierFor(f, owner);
      if (this.isGP(owner) && this.owns(f)) {
        if (f.deathDefier !== mine) f.deathDefier = mine;
      } else if (f.deathDefier === mine) {
        f.deathDefier = null;
      }
    }
  }

  private lightFuse(owner: Owner, relay = true): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.sd = { start: this.now, until: this.now + SD_FUSE_MS };
    s.lunge = null;
    s.recoil = null;
    s.reaiming = false;
    s.rDownAt = null;
    if (this.owns(f)) f.applyDisarm(SD_FUSE_MS + 200);
    this.sfx(owner, 'status-burn', f.x, 0.7, 0.9);
    this.sfx(owner, 'heartbeat', f.x, 1.6, 0.6);
    if (relay && owner === 'player') this.send(`gpx-sd:${Math.round(this.mx(f.x))}:${Math.round(f.y)}`);
  }

  private tickSelfDestruct(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.sd) continue;
      const f = this.fighter(owner);
      if (!this.isGP(owner) || !f) { s.sd = null; continue; }
      if (!this.owns(f)) {
        // The replica's own machine relays the blast; this only catches a lost relay.
        if (now >= s.sd.until + 1500) s.sd = null;
        continue;
      }
      f.hp = Math.max(f.hp, 1);
      if (now < s.sd.until) continue;
      s.sd = null;
      this.detonate(owner, f.x, f.y);
      if (owner === 'player') this.send(`gpx-sdx:${Math.round(this.mx(f.x))}:${Math.round(f.y)}`);
      // Took them with you: the match is theirs to lose, not yours. Otherwise you still die.
      const foe = owner === 'player' ? this.api.npc : this.api.player;
      const won = !this.api.isInvasion && !!foe && foe.hp <= 0;
      if (won) {
        this.stat(owner, 'selfDestructWins');
        continue;
      }
      s.sdDone = true;
      if (f.active && f.hp > 0) {
        f.hp = 0;
        f.emit('defeated');
        Sfx.playAt(f.isPlayerFighter ? 'death-player' : 'death-npc', f.x);
      }
    }
  }

  private detonate(owner: Owner, x: number, y: number): void {
    this.blast(owner, x, y, this.splash(owner, SD_RADIUS), SD_DMG);
    const fx = this.gfx(owner);
    fx.boom(x, y, this.splash(owner, SD_RADIUS), { color: GUNPOWDER.blaze, petals: 22, shrapnel: 18, smoke: 10, depth: 11 });
    fx.ring(x, y, 20, this.splash(owner, SD_RADIUS) * 1.5, GUNPOWDER.white, 520, 11, 5);
    this.sfx(owner, 'explosion-large', x, 0.8, 1);
    this.shake(owner, 420, 0.016);
  }

  // ── Click: Fire! / bayonet ─────────────────────────────────────────────────

  loaded(owner: Owner): boolean { return this.now >= this.side(owner).reloadUntil; }

  /** 0 just fired → 1 loaded. */
  reloadProgress(owner: Owner): number {
    const left = this.side(owner).reloadUntil - this.now;
    return left <= 0 ? 1 : Phaser.Math.Clamp(1 - left / this.reloadMs(owner), 0, 1);
  }

  doClick(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || s.sd) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    if (this.loaded(owner)) this.fireMusket(owner, ang);
    else this.thrust(owner, ang);
  }

  private fireMusket(owner: Owner, ang: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const c = Math.cos(ang), sn = Math.sin(ang);
    const mx = f.x + c * 34, my = f.y + sn * 34;
    this.balls.push({
      owner, kind: 'musket', x: mx, y: my, vx: c * SHOT_SPEED, vy: sn * SHOT_SPEED, r: SHOT_R, dmg: this.shotDmg(owner),
      hit: new Set(), live: this.simulates(owner), born: this.now,
    });
    s.reloadUntil = this.now + this.reloadMs(owner);
    s.lastShotAt = this.now;
    const fx = this.gfx(owner);
    fx.muzzle(mx, my, ang, 1.5, 10, GUNPOWDER.blaze);
    // The cloud a real musket leaves: a wall of white-grey smoke hanging where it went off.
    fx.smoke(mx, my, 9, { angle: ang, spread: 1.4, speed: 90, radius: 10, life: 1700, depth: 9, color: GUNPOWDER.smoke });
    fx.smoke(f.x + c * 18, f.y + sn * 18, 4, { spread: TAU, speed: 30, radius: 8, life: 1300, depth: 9 });
    this.sfx(owner, 'musket', f.x, 0.9, 0.9);
    this.shake(owner, 90, 0.004);
    const av = this.avatarOf(owner);
    if (av) av.play('dash', ang + Math.PI, 180);
  }

  private thrust(owner: Owner, ang: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (this.simulates(owner) && this.now < s.thrustReadyAt) return;
    s.thrustReadyAt = this.now + THRUST_CD;
    s.thrustUntil = this.now + THRUST_SHOW_MS;
    s.reloadUntil += THRUST_DELAY;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d > THRUST_REACH + this.bodyR(t)) continue;
      if (Math.abs(this.angDiff(Math.atan2(t.y - f.y, t.x - f.x), ang)) > THRUST_ARC && d > this.bodyR(t) + 8) continue;
      this.hurt(owner, t, this.thrustDmg(owner), f.x, f.y);
    }
    this.fx.push({ kind: 'thrust', owner, x: f.x, y: f.y, ang, born: this.now, ms: THRUST_SHOW_MS });
    this.sfx(owner, 'stab', f.x, 1.1, 0.6);
    const av = this.avatarOf(owner);
    if (av) av.play('punch', ang, THRUST_SHOW_MS + 60);
  }

  private tickBalls(dt: number): void {
    const b = this.api.bounds;
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const ball = this.balls[i];
      const ox = ball.x, oy = ball.y;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      let dead = !b.contains(ball.x, ball.y);
      for (const t of this.targetsOf(ball.owner)) {
        if (ball.hit.has(t)) continue;
        if (this.segDist(t.x, t.y, ox, oy, ball.x, ball.y) > this.bodyR(t) + ball.r) continue;
        ball.hit.add(t);
        if (ball.live) {
          this.hurt(ball.owner, t, ball.dmg, ball.x, ball.y);
          if (ball.kind === 'musket') this.stat(ball.owner, 'musketHits');
          if (ball.kind === 'round') {
            const sp = Math.hypot(ball.vx, ball.vy) || 1;
            this.knock(t, (ball.vx / sp) * KNOCK_SPEED, (ball.vy / sp) * KNOCK_SPEED, KNOCK_MS, ball.owner);
          }
        }
        this.gfx(ball.owner).flash(ball.x, ball.y, ball.kind === 'round' ? 22 : 12, 10, GUNPOWDER.gold);
        if (ball.kind === 'round') this.sfx(ball.owner, 'hit-heavy', t.x, 0.8, 0.6);
        // Only the soldiers' balls stop in the first body; musket balls and roundshot go through.
        if (ball.kind === 'soldier') { dead = true; break; }
      }
      if (dead) {
        if (ball.kind === 'round') this.gfx(ball.owner).smoke(ball.x, ball.y, 4, { spread: TAU, speed: 40, radius: 9, life: 800 });
        this.balls.splice(i, 1);
      }
    }
  }

  // ── E: Powder Slam ─────────────────────────────────────────────────────────

  doE(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || s.sd) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.lunge = { ang, until: this.now + SLAM_MS, hit: new Set() };
    s.recoil = null;
    s.slamShowUntil = this.now + SLAM_MS + 180;
    this.sfx(owner, 'whoosh', f.x, 0.8, 0.5);
    const av = this.avatarOf(owner);
    if (av) av.play('punch', ang, SLAM_MS + 160);
  }

  private tickLunges(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (s.recoil && (now >= s.recoil.until || !this.alive(f))) s.recoil = null;
      if (s.recoil && owner === 'npc' && this.owns(f)) {
        const p = this.clamp(f.x + s.recoil.vx * dt, f.y + s.recoil.vy * dt, this.bodyR(f));
        f.setPosition(p.x, p.y);
      }
      const l = s.lunge;
      if (!l) continue;
      if (!this.alive(f) || s.sd) { s.lunge = null; continue; }
      const c = Math.cos(l.ang), sn = Math.sin(l.ang);
      if (owner === 'npc' && this.owns(f)) {
        const p = this.clamp(f.x + c * SLAM_SPEED * dt, f.y + sn * SLAM_SPEED * dt, this.bodyR(f));
        f.setPosition(p.x, p.y);
      }
      // The butt connects with anyone in front.
      for (const t of this.targetsOf(owner)) {
        if (l.hit.has(t)) continue;
        const d = Math.hypot(t.x - f.x, t.y - f.y);
        if (d > this.bodyR(f) + this.bodyR(t) + SLAM_REACH) continue;
        if (Math.abs(this.angDiff(Math.atan2(t.y - f.y, t.x - f.x), l.ang)) > 1.1 && d > this.bodyR(t) + 10) continue;
        l.hit.add(t);
        this.slamHit(owner, t, l.ang);
      }
      // …or with the wall.
      if (this.owns(f)) {
        const w = this.wallAhead(f, c, sn);
        if (w) {
          s.lunge = null;
          this.wallBlast(owner, w.x, w.y);
          s.recoil = { vx: -c * RECOIL_SPEED, vy: -sn * RECOIL_SPEED, until: now + RECOIL_MS };
          continue;
        }
      }
      if (now >= l.until) {
        s.lunge = null;
        if (l.hit.size === 0) this.gfx(owner).smoke(f.x + c * 26, f.y + sn * 26, 3, { spread: TAU, speed: 30, radius: 6, life: 600, color: GUNPOWDER.ash });
      }
    }
  }

  private slamHit(owner: Owner, t: Fighter, ang: number): void {
    if (this.simulates(owner)) {
      this.hurt(owner, t, SLAM_DMG, t.x, t.y);
      this.stun(t, STUN_MS, owner);
      this.powder(t, owner);
    }
    this.fx.push({ kind: 'slam', owner, x: t.x, y: t.y, ang, born: this.now, ms: 320 });
    const fx = this.gfx(owner);
    fx.smoke(t.x, t.y, 7, { spread: TAU, speed: 60, radius: 8, life: 900, color: GUNPOWDER.char });
    fx.sparks(t.x, t.y, 6, ang, 10, GUNPOWDER.gold);
    this.sfx(owner, 'stone-slam', t.x, 1.3, 0.7);
    this.sfx(owner, 'status-stun', t.x, 1, 0.5);
    this.shake(owner, 110, 0.006);
  }

  private wallAhead(f: Fighter, c: number, sn: number): Pt | null {
    const b = this.api.bounds;
    const r = this.bodyR(f);
    if (c < -0.3 && f.x - r <= b.left + WALL_PAD) return { x: b.left, y: f.y };
    if (c > 0.3 && f.x + r >= b.right - WALL_PAD) return { x: b.right, y: f.y };
    if (sn < -0.3 && f.y - r <= b.top + WALL_PAD) return { x: f.x, y: b.top };
    if (sn > 0.3 && f.y + r >= b.bottom - WALL_PAD) return { x: f.x, y: b.bottom };
    return null;
  }

  private wallBlast(owner: Owner, x: number, y: number, relay = true): void {
    this.blast(owner, x, y, this.splash(owner, WALL_R), WALL_DMG);
    this.gfx(owner).boom(x, y, this.splash(owner, WALL_R) * 0.85, { color: GUNPOWDER.flame, petals: 10, shrapnel: 9, smoke: 5 });
    this.sfx(owner, 'explosion-small', x, 1, 0.8);
    this.shake(owner, 150, 0.008);
    if (relay && owner === 'player') this.send(`gpx-wb:${Math.round(this.mx(x))}:${Math.round(y)}`);
  }

  // ── R: Mortar Battery ──────────────────────────────────────────────────────

  doR(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f) || this.side(owner).sd) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const at = this.clamp(f.x - Math.cos(ang) * 30, f.y - Math.sin(ang) * 30 + 6, 26);
    const mine = this.mortars.filter((m) => m.owner === owner);
    if (mine.length >= this.mortarMax(owner)) {
      const old = mine[0];
      this.mortars.splice(this.mortars.indexOf(old), 1);
      this.gfx(owner).smoke(old.x, old.y, 5, { spread: TAU, speed: 40, radius: 9, life: 800 });
    }
    const tg = this.clamp(tx, ty, 10);
    this.mortars.push({ owner, x: at.x, y: at.y, tx: tg.x, ty: tg.y, nextAt: this.now + MORTAR_FIRST_MS, firedAt: -99999, seed: Math.random() * 10 });
    this.gfx(owner).smoke(at.x, at.y, 6, { spread: TAU, speed: 50, radius: 10, life: 700, color: GUNPOWDER.ash });
    this.sfx(owner, 'anvil', at.x, 0.7, 0.45);
    this.sfx(owner, 'trap-set', at.x, 0.8, 0.5);
  }

  mortarCount(owner: Owner): number { return this.mortars.filter((m) => m.owner === owner).length; }

  /** Point every one of `owner`'s mortars at (x, y) from their next shot on. */
  reaim(owner: Owner, x: number, y: number, relay = true): void {
    const tg = this.clamp(x, y, 10);
    for (const m of this.mortars) if (m.owner === owner) { m.tx = tg.x; m.ty = tg.y; }
    const s = this.side(owner);
    s.reaimLockUntil = this.now + REAIM_CD;
    const f = this.fighter(owner);
    if (this.owns(f)) f.addCooldownDelay(GUNPOWDER_ID.r, REAIM_CD);
    this.sfx(owner, 'drum-hit', f.x, 0.9, 0.6);
    if (relay && owner === 'player') this.send(`gpx-ra:${Math.round(this.mx(tg.x))}:${Math.round(tg.y)}`);
  }

  private tickMortars(): void {
    const now = this.now;
    for (const m of this.mortars) {
      if (now < m.nextAt) continue;
      const period = this.mortarPeriod(m.owner);
      m.nextAt += period;
      if (m.nextAt < now) m.nextAt = now + period;
      m.firedAt = now;
      this.shells.push({ owner: m.owner, sx: m.x, sy: m.y - 8, tx: m.tx, ty: m.ty, born: now, live: this.simulates(m.owner), mult: graftDamageMult(m) });
      const fx = this.gfx(m.owner);
      fx.muzzle(m.x, m.y - 10, -Math.PI / 2, 1.3, 9, GUNPOWDER.blaze);
      fx.smoke(m.x, m.y - 10, 6, { angle: -Math.PI / 2, spread: 1.6, speed: 60, radius: 9, life: 1200 });
      this.sfx(m.owner, 'mortar-launch', m.x, 1, 0.7);
    }
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const sh = this.shells[i];
      if (now - sh.born < SHELL_FLIGHT_MS) continue;
      this.shells.splice(i, 1);
      if (sh.live) {
        const hit = this.blast(sh.owner, sh.tx, sh.ty, this.splash(sh.owner, SHELL_R), SHELL_DMG * (sh.mult ?? 1));
        if (hit.length) this.stat(sh.owner, 'mortarHits', hit.length);
      }
      this.gfx(sh.owner).boom(sh.tx, sh.ty, this.splash(sh.owner, SHELL_R), { color: GUNPOWDER.flame, petals: 11, shrapnel: 8, smoke: 4 });
      this.sfx(sh.owner, 'explosion-medium', sh.tx, 0.95, 0.65);
      this.shake(sh.owner, 120, 0.005);
    }
  }

  // ── F: Cannon Barrage ──────────────────────────────────────────────────────

  doF(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || s.sd) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const at = this.clamp(f.x + Math.cos(ang) * 38, f.y + Math.sin(ang) * 38, 30);
    s.cannon = { owner, x: at.x, y: at.y, ang, born: this.now, firedAt: null, litUntil: 0 };
    const fx = this.gfx(owner);
    fx.smoke(at.x, at.y, 7, { spread: TAU, speed: 50, radius: 11, life: 800, color: GUNPOWDER.ash });
    this.sfx(owner, 'gear-turn', at.x, 0.6, 0.6);
    this.sfx(owner, 'anvil', at.x, 0.55, 0.4);
  }

  /** Ruin's spikes and Gravity's Harvest: enemy mortars, cannon and powder soldiers in the circle are gone. */
  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    const gone = (o: Pt, pad: number): boolean => {
      if (Math.hypot(o.x - x, o.y - y) > radius + pad) return false;
      n++;
      report?.(o.x, o.y);
      return true;
    };
    this.mortars = this.mortars.filter((m) => m.owner === exceptOwner || !gone(m, 14));
    const s = this.side(exceptOwner === 'player' ? 'npc' : 'player');
    if (s.cannon && gone(s.cannon, 20)) s.cannon = null;
    if (s.squad) {
      s.squad.soldiers = s.squad.soldiers.filter((so) => !gone(so, 10));
      if (!s.squad.soldiers.length) s.squad = null;
    }
    return n;
  }

  /**
   * Splice's Graft on the battery (none of it has health, so a graft on your own is damage only).
   * An enemy mortar in the circle changes hands and is laid on the caster's nearest enemy. The
   * cannon and the Fire-at-Will squad are one per side: each goes over only if the caster has
   * none (a squad whole, if any soldier is inside; a gunner whose cannon stays behind takes up
   * his musket instead). A squad volleys on its own clock at the new owner's aim.
   */
  graftSummons(x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    let n = 0;
    const mine = this.side(caster);
    const foeOwner: Owner = caster === 'player' ? 'npc' : 'player';
    const foe = this.side(foeOwner);
    const boost = (o: object, px: number, py: number): void => {
      if (dryRun ? graftStacks(o) < GRAFT_MAX_STACKS : graftBoost(o)) { report?.(px, py, false); n++; }
    };
    const aim = (): Pt => {
      const f = this.fighter(caster);
      const t = this.nearest(this.targetsOf(caster), f.x, f.y);
      return t ? this.clamp(t.x, t.y, 10) : this.aimPoint(caster);
    };
    // Own first, so a converted piece is not boosted by the same cast.
    for (const m of this.mortars) {
      if (m.owner === caster && Math.hypot(m.x - x, m.y - y) <= radius + 14) boost(m, m.x, m.y);
    }
    if (mine.cannon && Math.hypot(mine.cannon.x - x, mine.cannon.y - y) <= radius + 20) boost(mine.cannon, mine.cannon.x, mine.cannon.y);
    const sqIn = (q: Squad): Soldier | undefined => q.soldiers.find((so) => Math.hypot(so.x - x, so.y - y) <= radius + 10);
    const own = mine.squad && sqIn(mine.squad);
    if (mine.squad && own) boost(mine.squad, own.x, own.y);

    for (const m of this.mortars) {
      if (m.owner === caster || Math.hypot(m.x - x, m.y - y) > radius + 14) continue;
      report?.(m.x, m.y, true);
      n++;
      if (dryRun) continue;
      m.owner = caster;
      const tg = aim();
      m.tx = tg.x; m.ty = tg.y;
    }
    const c = foe.cannon;
    let cannonMoved = false;
    if (c && !mine.cannon && Math.hypot(c.x - x, c.y - y) <= radius + 20) {
      report?.(c.x, c.y, true);
      n++;
      if (!dryRun) {
        c.owner = caster;
        mine.cannon = c;
        foe.cannon = null;
        c.born = this.now;
        cannonMoved = true;
      }
    }
    const q = foe.squad;
    const so = q && sqIn(q);
    if (q && so && !mine.squad) {
      report?.(so.x, so.y, true);
      n++;
      if (!dryRun) {
        q.owner = caster;
        q.live = this.simulates(caster);
        const tg = aim();
        q.aimX = tg.x; q.aimY = tg.y;
        if (!cannonMoved) for (const s2 of q.soldiers) s2.gunner = false;
        mine.squad = q;
        foe.squad = null;
      }
    }
    return n;
  }

  /** The cannon is out and has not fired yet. */
  cannonReady(owner: Owner): boolean { const c = this.side(owner).cannon; return !!c && c.firedAt === null; }

  /** Touch the cannon off along `ang` (or wherever it points). A manned cannon may fire again. */
  fireCannon(owner: Owner, ang?: number, relay = true): void {
    const c = this.side(owner).cannon;
    if (!c) return;
    if (ang !== undefined) c.ang = ang;
    const ca = Math.cos(c.ang), sa = Math.sin(c.ang);
    const mx = c.x + ca * 34, my = c.y - 3 + sa * 34;
    this.balls.push({
      owner, kind: 'round', x: mx, y: my, vx: ca * ROUND_SPEED, vy: sa * ROUND_SPEED, r: ROUND_R, dmg: ROUND_DMG * graftDamageMult(c),
      hit: new Set(), live: this.simulates(owner), born: this.now,
    });
    c.firedAt = this.now;
    const fx = this.gfx(owner);
    fx.muzzle(mx, my, c.ang, 2.4, 10, GUNPOWDER.blaze);
    fx.smoke(mx, my, 12, { angle: c.ang, spread: 1.5, speed: 110, radius: 14, life: 1900, depth: 9 });
    fx.smoke(c.x, c.y, 5, { spread: TAU, speed: 40, radius: 10, life: 1100, depth: 9 });
    this.sfx(owner, 'explosion-medium', c.x, 0.6, 0.9);
    this.sfx(owner, 'musket', c.x, 0.45, 0.7);
    this.shake(owner, 200, 0.01);
    if (relay && owner === 'player') this.send(`gpx-cf:${this.ma(c.ang).toFixed(3)}`);
  }

  private tickCannons(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const c = s.cannon;
      if (!c) continue;
      if (c.firedAt !== null) {
        if (now - c.firedAt >= CANNON_FADE_MS) {
          this.gfx(owner).smoke(c.x, c.y, 6, { spread: TAU, speed: 40, radius: 11, life: 900, color: GUNPOWDER.ash });
          s.cannon = null;
        }
        continue;
      }
      // Unfired: the barrel follows the cursor (or, for a bot, its target).
      const manned = !!s.squad && s.squad.soldiers.some((x) => x.gunner);
      if (this.simulates(owner) || owner === 'player') {
        const p = manned && s.squad ? { x: s.squad.aimX, y: s.squad.aimY } : this.aimPoint(owner);
        const want = Math.atan2(p.y - c.y, p.x - c.x);
        const d = this.angDiff(want, c.ang);
        const step = CANNON_TURN * dt;
        c.ang += Math.abs(d) <= step ? d : Math.sign(d) * step;
      }
      if (this.simulates(owner) && now - c.born >= CANNON_AUTO_MS && !manned) this.fireCannon(owner);
    }
  }

  // ── Q: Fire at Will! ───────────────────────────────────────────────────────

  doQ(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || s.sd) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const px = Math.cos(ang + Math.PI / 2), py = Math.sin(ang + Math.PI / 2);
    const soldiers: Soldier[] = [];
    const cannon = s.cannon;
    for (const sd of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const d = 40 + k * 32;
        const p = this.clamp(f.x + px * sd * d - Math.cos(ang) * 6, f.y + py * sd * d - Math.sin(ang) * 6, 20);
        soldiers.push({ x: p.x, y: p.y, seed: Math.random() * 10, aim: ang, gunner: false });
      }
    }
    if (cannon) {
      // The soldier nearest the cannon takes the gun: he forms up behind its breech instead.
      let best = 0, bd = Infinity;
      soldiers.forEach((so, i) => { const d = Math.hypot(so.x - cannon.x, so.y - cannon.y); if (d < bd) { bd = d; best = i; } });
      const g = this.clamp(cannon.x - Math.cos(cannon.ang) * 30, cannon.y - Math.sin(cannon.ang) * 30, 18);
      soldiers[best] = { ...soldiers[best], x: g.x, y: g.y, gunner: true };
      cannon.firedAt = null; // the crew reloads it
    }
    s.squad = {
      owner, born: this.now, volleyAt: this.now + VOLLEY_MS, aimX: tx, aimY: ty, firedAt: null, soldiers,
      live: this.simulates(owner),
    };
    const fx = this.gfx(owner);
    for (const so of soldiers) {
      fx.smoke(f.x, f.y, 1, { angle: Math.atan2(so.y - f.y, so.x - f.x), spread: 0.3, speed: Math.hypot(so.x - f.x, so.y - f.y) * 1.2, radius: 9, life: 700, color: GUNPOWDER.ash });
    }
    this.sfx(owner, 'grenade-throw', f.x, 0.8, 0.6);
    this.sfx(owner, 'smoke', f.x, 1, 0.7);
    this.sfx(owner, 'drum-hit', f.x, 1.1, 0.5);
    const av = this.avatarOf(owner);
    if (av) av.play('raise');
  }

  private tickSquads(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const q = s.squad;
      if (!q) continue;
      if (q.firedAt === null) {
        // Present arms along the live aim.
        if (owner === 'player' || this.simulates(owner)) {
          const p = this.aimPoint(owner);
          q.aimX = p.x; q.aimY = p.y;
        }
        for (const so of q.soldiers) so.aim = Math.atan2(q.aimY - so.y, q.aimX - so.x);
        const due = q.volleyAt + (q.live || owner === 'player' ? 0 : VOLLEY_GRACE_MS);
        if (now >= due) this.volley(owner);
        continue;
      }
      if (now - q.firedAt < SOLDIER_FUSE_MS) continue;
      // Every soldier goes up where he stands.
      s.squad = null;
      const fx = this.gfx(owner);
      q.soldiers.forEach((so, i) => {
        if (q.live) this.blast(owner, so.x, so.y, this.splash(owner, SOLDIER_BOOM_R), SOLDIER_BOOM_DMG * graftDamageMult(q));
        this.api.scene.time.delayedCall(i * 45, () => fx.boom(so.x, so.y, this.splash(owner, SOLDIER_BOOM_R) * 0.85, { color: GUNPOWDER.flame, petals: 9, shrapnel: 6, smoke: 3 }));
      });
      this.sfx(owner, 'explosion-large', q.soldiers[0]?.x ?? 0, 1.1, 0.8);
      this.shake(owner, 260, 0.012);
    }
  }

  /** The whole line fires at once. The gunner touches off the cannon. */
  private volley(owner: Owner, aim?: Pt, relay = true): void {
    const q = this.side(owner).squad;
    if (!q || q.firedAt !== null) return;
    if (aim) { q.aimX = aim.x; q.aimY = aim.y; }
    q.firedAt = this.now;
    const fx = this.gfx(owner);
    for (const so of q.soldiers) {
      const base = Math.atan2(q.aimY - so.y, q.aimX - so.x);
      so.aim = base;
      if (so.gunner) {
        const c = this.side(owner).cannon;
        if (c) this.fireCannon(owner, Math.atan2(q.aimY - c.y, q.aimX - c.x), false);
        continue;
      }
      const a = base + (Math.random() - 0.5) * 2 * SOLDIER_SPREAD;
      const mx = so.x + Math.cos(a) * 22, my = so.y + 3 + Math.sin(a) * 22;
      this.balls.push({
        owner, kind: 'soldier', x: mx, y: my, vx: Math.cos(a) * SOLDIER_SPEED, vy: Math.sin(a) * SOLDIER_SPEED,
        r: 5, dmg: SOLDIER_DMG * graftDamageMult(q), hit: new Set(), live: q.live, born: this.now,
      });
      fx.muzzle(mx, my, a, 0.9, 10, GUNPOWDER.blaze);
      fx.smoke(mx, my, 3, { angle: a, spread: 1.2, speed: 60, radius: 8, life: 1400 });
    }
    this.sfx(owner, 'musket', q.soldiers[0]?.x ?? 0, 0.8, 1);
    this.sfx(owner, 'shotgun', q.soldiers[0]?.x ?? 0, 0.7, 0.7);
    this.shake(owner, 160, 0.008);
    if (relay && owner === 'player') this.send(`gpx-qv:${Math.round(this.mx(q.aimX))}:${Math.round(q.aimY)}`);
  }

  // ── Mastery: Fireworks (passive) ───────────────────────────────────────────

  private masteryFor(owner: Owner): boolean {
    if (!this.isGP(owner)) return false;
    return owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn();
  }

  private wallTouchedBy(f: Fighter): WallSide | null {
    const wb = this.api.bounds;
    const r = this.bodyR(f);
    if (f.x - r <= wb.x + FIREWORK_WALL_PAD) return 'left';
    if (f.x + r >= wb.right - FIREWORK_WALL_PAD) return 'right';
    if (f.y - r <= wb.y + FIREWORK_WALL_PAD) return 'top';
    if (f.y + r >= wb.bottom - FIREWORK_WALL_PAD) return 'bottom';
    return null;
  }

  private tickFireworks(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      if (!this.masteryFor(owner)) continue;
      const f = this.fighter(owner);
      if (!this.alive(f) || !this.owns(f)) continue; // a replica's plants arrive by relay
      const s = this.side(owner);
      if (now - s.lastPlantAt < FIREWORK_PLANT_CD_MS) continue;
      const side = this.wallTouchedBy(f);
      if (!side) continue;
      const wb = this.api.bounds;
      const x = side === 'left' ? wb.x : side === 'right' ? wb.right : Phaser.Math.Clamp(f.x, wb.x, wb.right);
      const y = side === 'top' ? wb.y : side === 'bottom' ? wb.bottom : Phaser.Math.Clamp(f.y, wb.y, wb.bottom);
      if (this.fireworks.some((fw) => !fw.launched && fw.owner === owner && Math.hypot(fw.x - x, fw.y - y) < FIREWORK_MIN_GAP)) continue;
      this.plantFirework(owner, x, y, side);
      s.lastPlantAt = now;
      if (owner === 'player') {
        const ms = side === 'left' ? 'right' : side === 'right' ? 'left' : side;
        this.send(`gpx-fw:${Math.round(this.mx(x))}:${Math.round(y)}:${ms}`);
      }
    }

    const wb = this.api.bounds;
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const fw = this.fireworks[i];
      if (!fw.launched) {
        if (now < fw.launchAt) continue;
        fw.launched = true;
        const ang = Math.atan2(fw.dy, fw.dx);
        const fx = this.gfx(fw.owner);
        fx.muzzle(fw.x, fw.y, ang, 1, 11, fw.color);
        fx.smoke(fw.x, fw.y, 5, { angle: ang + Math.PI, spread: 1.7, radius: 6, life: 700, depth: 9 });
      }
      fw.px += fw.dx * FIREWORK_SPEED * dt;
      fw.py += fw.dy * FIREWORK_SPEED * dt;
      let foe: Fighter | null = null;
      for (const t of this.targetsOf(fw.owner)) {
        if (Math.hypot(fw.px - t.x, fw.py - t.y) <= FIREWORK_HIT_RADIUS + this.bodyR(t)) { foe = t; break; }
      }
      const out = fw.px <= wb.x || fw.px >= wb.right || fw.py <= wb.y || fw.py >= wb.bottom;
      if (!foe && !out) continue;
      if (foe && fw.live) this.hurt(fw.owner, foe, FIREWORK_DAMAGE, fw.px, fw.py);
      if (fw.live) this.blast(fw.owner, fw.px, fw.py, this.splash(fw.owner, FIREWORK_AOE_RADIUS), FIREWORK_AOE_DAMAGE, foe ?? undefined);
      this.gfx(fw.owner).starShell(fw.px, fw.py, this.splash(fw.owner, FIREWORK_AOE_RADIUS), fw.color, 11);
      this.api.scene.cameras.main.shake(90, 0.002);
      this.fireworks.splice(i, 1);
    }
  }

  private plantFirework(owner: Owner, x: number, y: number, side: WallSide): void {
    const dx = side === 'left' ? 1 : side === 'right' ? -1 : 0;
    const dy = side === 'top' ? 1 : side === 'bottom' ? -1 : 0;
    this.fireworks.push({
      owner, x, y, dx, dy, launchAt: this.now + FIREWORK_FUSE_MS, launched: false, px: x, py: y,
      color: FIREWORK_SHELL_COLORS[Math.floor(Math.random() * FIREWORK_SHELL_COLORS.length)],
      live: this.simulates(owner),
    });
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    for (const [f, d] of this.defiers) if (f.deathDefier === d) f.deathDefier = null;
    this.sides = { player: makeSide(), npc: makeSide() };
    this.balls = [];
    this.mortars = [];
    this.shells = [];
    this.fireworks = [];
    this.fx = [];
    this.powders.clear();
    this.stuns.clear();
    this.yanks.clear();
    this.defiers.clear();
    this.barsMode = '';
    this.t = 0;
    this.fxBy = { player: null, npc: null };
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.bodyGfx, this.airGfx, this.uiGfx]) g?.destroy();
    this.groundGfx = this.bodyGfx = this.airGfx = this.uiGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2.6);
    if (!this.bodyGfx) this.bodyGfx = scene.add.graphics().setDepth(4.9);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(9.6);
    if (!this.uiGfx) this.uiGfx = scene.add.graphics().setDepth(10.2);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new GunpowderAvatar(this.api.scene, this.col(owner), owner);
  }

  private avatarOf(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }

  private ensureAvatars(): void {
    if (this.isGP('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isGP('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isGP('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isGP('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private updateAvatars(delta: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const av = this.avatarOf(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      const s = this.side(owner);
      const ang = this.aimAngle(owner);
      av.setFacing(ang);
      av.setMastered(this.masteryFor(owner));
      if (av instanceof GunpowderAvatar) {
        const loaded = this.loaded(owner);
        av.setAmmo(loaded ? 1 : 0, 1);
        const heat = Phaser.Math.Clamp(1 - (now - s.lastShotAt) / 900, 0, 1);
        if (s.sd) av.setGun('ready', 0, 1);
        else if (now < s.slamShowUntil) av.setGun('slam');
        else if (now < s.thrustUntil) av.setGun('thrust');
        else if (!loaded && now - s.lastShotAt > 250) av.setGun('reload', this.reloadProgress(owner));
        else av.setGun('ready', 0, heat);
        const reloadPose = !loaded && now - s.lastShotAt > 250 && now >= s.thrustUntil && now >= s.slamShowUntil;
        if (s.sd) av.setHold('brace', ang);
        else if (reloadPose) av.setHold('brace', ang);
        else if (now < s.slamShowUntil || now < s.thrustUntil) av.setHold(null);
        else av.setHold('gun', ang);
      }
      av.update(delta, f?.x ?? 0, f?.y ?? 0, this.alive(f) || !!s.sd ? 1 : 0);
    }
  }

  private anyGP(): boolean { return BOTH.some((o) => this.isGP(o)); }

  private idle(): boolean {
    if (this.anyGP()) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !(this.balls.length || this.mortars.length || this.shells.length || this.fireworks.length || this.fx.length
      || this.powders.size || this.stuns.size || this.yanks.size || this.sides.player.cannon || this.sides.npc.cannon
      || this.sides.player.squad || this.sides.npc.squad);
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
    this.installDefiers();
    this.tickSelfDestruct();
    this.tickLunges(dt);
    this.tickBalls(dt);
    this.tickMortars();
    this.tickCannons(dt);
    this.tickSquads();
    this.tickFireworks(dt);
    this.tickStuns();
    this.tickYanks(dt);
    this.tickPowder();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.relabelBars();
    this.draw();
    this.updateAvatars(delta);
  }

  /** The tray: the click reads Bayonet while reloading, F reads Fire! while the cannon waits. */
  private relabelBars(): void {
    if (!this.isGP('player')) { this.barsMode = ''; return; }
    const mode = `${this.loaded('player') ? 'L' : 'B'}${this.cannonReady('player') ? 'C' : ''}`;
    if (mode === this.barsMode) return;
    this.barsMode = mode;
    this.api.abilityBars.forEach((bar) => {
      const ab = gunpowderElement.abilities.find((a) => a.id === bar.abilityId);
      if (!ab) return;
      let name = ab.name;
      if (ab.id === GUNPOWDER_ID.click && !this.loaded('player')) name = 'Bayonet (reloading)';
      if (ab.id === GUNPOWDER_ID.f && this.cannonReady('player')) name = 'Fire the Cannon!';
      bar.lbl?.setText(`${ab.displayKey}  ${name}`);
    });
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx, bg = this.bodyGfx, ag = this.airGfx, ug = this.uiGfx;
    if (!gg || !bg || !ag || !ug) return;
    gg.clear(); bg.clear(); ag.clear(); ug.clear();
    const now = this.now;
    const t = this.t;

    // Where every mortar is laid, and the shells coming down on it.
    for (const m of this.mortars) {
      const due = 1 - Phaser.Math.Clamp((m.nextAt - now) / this.mortarPeriod(m.owner), 0, 1);
      if (m.owner === 'player' || this.isGP(m.owner)) drawMortarMark(gg, this.col(m.owner), m.tx, m.ty, this.splash(m.owner, SHELL_R), due * 0.4, t, 0.55);
    }
    for (const sh of this.shells) {
      const k = Phaser.Math.Clamp((now - sh.born) / SHELL_FLIGHT_MS, 0, 1);
      drawMortarMark(gg, this.col(sh.owner), sh.tx, sh.ty, this.splash(sh.owner, SHELL_R), 0.4 + 0.6 * k, t);
    }

    // Mortars and cannons on the field.
    for (const m of this.mortars) {
      const kick = Phaser.Math.Clamp(1 - (now - m.firedAt) / 300, 0, 1);
      const ready = 1 - Phaser.Math.Clamp((m.nextAt - now) / 1500, 0, 1);
      drawMortar(bg, this.col(m.owner), m.x, m.y, Math.atan2(m.ty - m.y, m.tx - m.x), kick, ready, t + m.seed);
    }
    for (const owner of BOTH) {
      const c = this.side(owner).cannon;
      if (!c) continue;
      const kick = c.firedAt !== null ? Phaser.Math.Clamp(1 - (now - c.firedAt) / 260, 0, 1) : 0;
      const fade = c.firedAt !== null ? Phaser.Math.Clamp(1 - (now - c.firedAt - (CANNON_FADE_MS - 500)) / 500, 0, 1) : 1;
      const q = this.side(owner).squad;
      const lit = q && q.firedAt === null && q.soldiers.some((s) => s.gunner) ? Phaser.Math.Clamp((now - q.born) / VOLLEY_MS, 0, 1) : 0;
      drawCannon(bg, this.col(owner), c.x, c.y, c.ang, kick, t, fade, lit);
      if (owner === 'player' && c.firedAt === null) {
        // The line of fire, faint, while you lay the gun.
        ug.lineStyle(1.2, this.api.color('player', GUNPOWDER.gold), 0.28);
        ug.lineBetween(c.x + Math.cos(c.ang) * 40, c.y + Math.sin(c.ang) * 40, c.x + Math.cos(c.ang) * 420, c.y + Math.sin(c.ang) * 420);
      }
    }

    // The firing line.
    for (const owner of BOTH) {
      const q = this.side(owner).squad;
      if (!q) continue;
      const age = now - q.born;
      const form = Phaser.Math.Clamp(age / FORM_MS, 0, 1);
      const level = q.firedAt !== null ? 1 - Phaser.Math.Clamp((now - q.firedAt - 400) / 500, 0, 0.6)
        : Phaser.Math.Clamp((age - FORM_MS) / (VOLLEY_MS - FORM_MS), 0, 1);
      const fuse = q.firedAt !== null ? Phaser.Math.Clamp((now - q.firedAt) / SOLDIER_FUSE_MS, 0, 1) : 0;
      const sorted = [...q.soldiers].sort((a, b) => a.y - b.y);
      for (const so of sorted) {
        drawPowderSoldier(bg, this.col(owner), so.x, so.y, so.aim, form, so.gunner ? 0 : level, fuse, t, so.seed);
      }
    }

    // Fireworks on the walls and in flight.
    for (const fw of this.fireworks) {
      if (!fw.launched) {
        const fuse = Phaser.Math.Clamp(1 - (fw.launchAt - now) / FIREWORK_FUSE_MS, 0, 1);
        GunpowderFx.drawFireworkTube(bg, this.col(fw.owner), fw.x, fw.y, fw.dx, fw.dy, fuse, fw.color, t);
      } else {
        GunpowderFx.drawFireworkFlight(ag, this.col(fw.owner), fw.px, fw.py, fw.dx, fw.dy, fw.color, t);
      }
    }

    // Balls, shells, thrusts.
    for (const b of this.balls) {
      const a = Math.atan2(b.vy, b.vx);
      const trail = Math.min(70, (now - b.born) * 1.1);
      if (b.kind === 'round') drawRoundshot(ag, this.col(b.owner), b.x, b.y, a, t);
      else drawMusketBall(ag, this.col(b.owner), b.x, b.y, a, t, b.kind === 'soldier' ? trail * 0.5 : trail);
    }
    for (const sh of this.shells) {
      const k = Phaser.Math.Clamp((now - sh.born) / SHELL_FLIGHT_MS, 0, 1);
      const x = sh.sx + (sh.tx - sh.sx) * k, y = sh.sy + (sh.ty - sh.sy) * k;
      drawShell(ag, this.col(sh.owner), x, y, 4 * SHELL_PEAK * k * (1 - k), t);
    }
    for (const e of this.fx) {
      const k = (now - e.born) / e.ms;
      const col = this.col(e.owner);
      if (e.kind === 'thrust') {
        const c = Math.cos(e.ang), s = Math.sin(e.ang);
        const reach = 30 + THRUST_REACH * Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.5);
        ag.lineStyle(3, col(GUNPOWDER.chrome), 0.7 * (1 - k));
        ag.lineBetween(e.x + c * 30, e.y + s * 30, e.x + c * reach, e.y + s * reach);
        ag.lineStyle(1.2, col(GUNPOWDER.white), 0.9 * (1 - k));
        ag.lineBetween(e.x + c * 36, e.y + s * 36, e.x + c * reach, e.y + s * reach);
      } else {
        ag.lineStyle(4 * (1 - k), col(GUNPOWDER.gold), 0.8 * (1 - k));
        ag.strokeCircle(e.x, e.y, 14 + 26 * k);
      }
    }

    // Powder, stuns, Self-Destruct.
    for (const [f, p] of this.powders) {
      if (!this.alive(f) || f.forceInvisible) continue;
      const k = Phaser.Math.Clamp((p.until - now) / 600, 0, 1);
      drawPowderCoat(ag, this.col(p.owner), f.x, f.y, this.bodyR(f), k, t);
    }
    for (const [f, s] of this.stuns) {
      if (!this.alive(f)) continue;
      drawStunStars(ag, this.col(s.by), f.x, f.y - this.bodyR(f) - 14, t, Phaser.Math.Clamp((s.until - now) / 150, 0, 1));
    }
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.sd) continue;
      const f = this.fighter(owner);
      if (!f) continue;
      const k = Phaser.Math.Clamp((now - s.sd.start) / SD_FUSE_MS, 0, 1);
      drawSelfDestruct(ag, this.col(owner), f.x, f.y, this.splash(owner, SD_RADIUS), k, t);
    }

    // Re-aiming the battery: a ghost ring at the cursor and a line from every mortar.
    const ps = this.side('player');
    if (ps.reaiming) {
      const p = this.aimPoint('player');
      const col = this.col('player');
      drawAimGhost(ug, col, p.x, p.y, this.splash('player', SHELL_R), t);
      ug.lineStyle(1, col(GUNPOWDER.gold), 0.35);
      for (const m of this.mortars) if (m.owner === 'player') ug.lineBetween(m.x, m.y - 8, p.x, p.y);
    }
  }

  // ── Input ──────────────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isGP('player')) return;
    const p = this.api.player;
    const s = this.side('player');
    const down = pointer.leftButtonDown();
    const pressed = down && !s.ptrWasDown;
    s.ptrWasDown = down;
    if (!this.alive(p) || s.sd) { s.rDownAt = null; s.reaiming = false; return; }
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const ready = (id: string): boolean => p.getCooldownRatio(id) >= 1;
    const denied = (): void => Sfx.play('ui-denied', { volume: 0.3 });

    if (pressed) p.castAbility(GUNPOWDER_ID.click, ctx());

    if (just(eKey)) { if (!p.castAbility(GUNPOWDER_ID.e, ctx())) denied(); }

    // R: a tap sets down a mortar; holding it (with a battery to aim) re-lays every mortar.
    const now = this.now;
    if (rKey.isDown) {
      if (s.rDownAt === null) {
        s.rDownAt = now;
        if (this.mortarCount('player') === 0) {
          // Nothing to re-aim: the press is a plain cast.
          if (!p.castAbility(GUNPOWDER_ID.r, ctx())) denied();
          s.rDownAt = -1;
        }
      } else if (s.rDownAt >= 0 && !s.reaiming && now - s.rDownAt >= HOLD_MS) {
        if (ready(GUNPOWDER_ID.r)) s.reaiming = true;
      }
    } else if (s.rDownAt !== null) {
      if (s.reaiming) {
        this.reaim('player', this.api.pointer.worldX, this.api.pointer.worldY);
      } else if (s.rDownAt >= 0) {
        if (!p.castAbility(GUNPOWDER_ID.r, ctx())) denied();
      }
      s.rDownAt = null;
      s.reaiming = false;
    }

    if (just(fKey)) {
      if (this.cannonReady('player')) this.fireCannon('player');
      else if (!p.castAbility(GUNPOWDER_ID.f, ctx())) denied();
    }
    if (just(qKey)) p.castAbility(GUNPOWDER_ID.q, ctx());
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  private moveOf(owner: Owner): Yank | 'held' | null {
    const f = this.fighter(owner);
    if (!f) return null;
    const st = this.stuns.get(f);
    if (st && this.now < st.until) return 'held';
    const s = this.side(owner);
    if (this.isGP(owner)) {
      if (s.sd) return 'held';
      if (s.recoil) return s.recoil;
      if (s.lunge) return { vx: Math.cos(s.lunge.ang) * SLAM_SPEED, vy: Math.sin(s.lunge.ang) * SLAM_SPEED, until: s.lunge.until };
    }
    return this.yanks.get(f) ?? null;
  }

  playerVelocity(_speed: number): { vx: number; vy: number } | null {
    const m = this.moveOf('player');
    if (!m) return null;
    if (m === 'held') return { vx: 0, vy: 0 };
    return { vx: m.vx, vy: m.vy };
  }

  isPlayerControlLost(): boolean { return !!this.moveOf('player'); }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n || !this.owns(n)) return false;
    return !!this.moveOf('npc');
  }

  getBarRatio(abilityId: string, time: number): number | null {
    if (!this.isGP('player')) return null;
    const s = this.side('player');
    switch (abilityId) {
      case GUNPOWDER_ID.click: return this.reloadProgress('player');
      case GUNPOWDER_ID.r: return time < s.reaimLockUntil ? 1 - (s.reaimLockUntil - time) / REAIM_CD : null;
      case GUNPOWDER_ID.f: return this.cannonReady('player') ? 1 : null;
    }
    return null;
  }

  /** Online pseudo-casts, all `gpx-`. Coordinates arrive in the sender's frame (mirrored here). */
  replayNet(id: string): boolean {
    if (!id.startsWith('gpx-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const me = this.api.player;
    switch (head) {
      case 'gpx-wb': this.wallBlast('npc', this.mx(n(0)), n(1), false); break;
      case 'gpx-ra': this.reaim('npc', this.mx(n(0)), n(1), false); break;
      case 'gpx-cf': this.fireCannon('npc', this.ma(n(0)), false); break;
      case 'gpx-qv': this.volley('npc', { x: this.mx(n(0)), y: n(1) }, false); break;
      case 'gpx-sd': if (!this.side('npc').sd) this.lightFuse('npc', false); break;
      case 'gpx-sdx': this.side('npc').sd = null; this.detonate('npc', this.mx(n(0)), n(1)); break;
      case 'gpx-pb': this.powderBurst('npc', this.mx(n(0)), n(1), false); break;
      case 'gpx-fw': {
        const side = rest[2] as WallSide;
        if (side === 'left' || side === 'right' || side === 'top' || side === 'bottom') this.plantFirework('npc', this.mx(n(0)), n(1), side);
        break;
      }
      // Applied by our own sim to our own body.
      case 'gpx-st': if (this.alive(me)) this.stun(me, n(0), 'npc'); break;
      case 'gpx-kb': if (this.alive(me)) this.knock(me, n(0), n(1), n(2), 'npc'); break;
      case 'gpx-pw': if (this.alive(me)) this.powder(me, 'npc', n(0)); break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every geometry check kit-side:
  //   Powder Slam → powder: once the target is powdered, every hit is worth a burst, so the bot
  //     spends its hits then — musket (if loaded), the cannon, a mortar re-lay (`npcPowderWindow`).
  //   Powder Slam → stun → artillery: a stunned target stands still, so the bot re-lays its
  //     battery onto it (`npcReaimSpot`) and lines the cannon up (`npcCannonOnTarget`).
  //   Cannon → Fire at Will!: with a cannon on the field the bot calls the volley, so a soldier
  //     mans the gun and both fire together (`npcCannonCrewed`).
  //   Reload → bayonet: while reloading and in reach it thrusts instead of waiting.
  //   Wall → recoil: pinned to a wall with the target on top of it, it slams the wall to blast
  //     clear (`npcWallEscape`).

  /** Target is powdered by us: anything that lands now also detonates. Side-effect free. */
  npcPowderWindow(target: Fighter): boolean { return this.isPowdered(target, 'npc'); }

  /** Where to re-lay the battery: on a target that is held still, if the mortars are aimed elsewhere. */
  npcReaimSpot(target: Fighter): Pt | null {
    if (this.mortarCount('npc') === 0) return null;
    if (!this.isStunned(target) && !this.isPowdered(target, 'npc')) return null;
    const off = this.mortars.some((m) => m.owner === 'npc' && Math.hypot(m.tx - target.x, m.ty - target.y) > SHELL_R * 0.6);
    return off ? { x: target.x, y: target.y } : null;
  }

  /** The unfired cannon is laid on the target. */
  npcCannonOnTarget(target: Fighter): boolean {
    const c = this.side('npc').cannon;
    if (!c || c.firedAt !== null) return false;
    const want = Math.atan2(target.y - c.y, target.x - c.x);
    const miss = Math.abs(this.angDiff(want, c.ang)) * Math.hypot(target.x - c.x, target.y - c.y);
    return miss < this.bodyR(target) + ROUND_R;
  }

  /** A cannon is on the field for the volley to crew. */
  npcCannonCrewed(): boolean { return !!this.side('npc').cannon; }

  /** Backed against a wall with the target close: slam the wall to launch clear. Returns the slam aim. */
  npcWallEscape(target: Fighter): Pt | null {
    const f = this.fighter('npc');
    const b = this.api.bounds;
    const r = this.bodyR(f) + 30;
    if (Math.hypot(target.x - f.x, target.y - f.y) > 170) return null;
    if (f.x - r <= b.left) return { x: b.left - 50, y: f.y };
    if (f.x + r >= b.right) return { x: b.right + 50, y: f.y };
    if (f.y - r <= b.top) return { x: f.x, y: b.top - 50 };
    if (f.y + r >= b.bottom) return { x: f.x, y: b.bottom + 50 };
    return null;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    if (s.sd || s.lunge || s.recoil) return null;
    const ready = (id: string): boolean => b.self.getCooldownRatio(id) >= 1;
    const loaded = this.loaded('npc');
    const powdered = this.npcPowderWindow(tgt);
    const stunned = this.isStunned(tgt);

    // The cannon: fire once it is laid on the target (sooner if they are powdered or held).
    if (this.cannonReady('npc') && !s.squad && (this.npcCannonOnTarget(tgt) || ((powdered || stunned) && b.dist < 500))) {
      this.fireCannon('npc', Math.atan2(tgt.y - (s.cannon?.y ?? 0), tgt.x - (s.cannon?.x ?? 0)));
      return null;
    }

    if (!b.skipSpecials) {
      const wall = this.npcWallEscape(tgt);
      if (wall && ready(GUNPOWDER_ID.e) && b.hpRatio < 0.6) { const c = cast(GUNPOWDER_ID.e, wall.x, wall.y); if (c) return c; }
      if (ready(GUNPOWDER_ID.q) && b.dist < 520 && (this.npcCannonCrewed() || powdered || stunned || b.dist < 320)) {
        const c = cast(GUNPOWDER_ID.q, tgt.x, tgt.y); if (c) return c;
      }
      const spot = this.npcReaimSpot(tgt);
      if (spot && ready(GUNPOWDER_ID.r) && s.reaimLockUntil <= this.now) { this.reaim('npc', spot.x, spot.y); return null; }
      if (ready(GUNPOWDER_ID.e) && b.dist < 130 && !powdered) { const c = cast(GUNPOWDER_ID.e, tgt.x, tgt.y); if (c) return c; }
      if (ready(GUNPOWDER_ID.r) && this.mortarCount('npc') < this.mortarMax('npc')) { const c = cast(GUNPOWDER_ID.r, tgt.x, tgt.y); if (c) return c; }
      if (ready(GUNPOWDER_ID.f) && !s.cannon && b.dist > 140 && b.dist < 560) { const c = cast(GUNPOWDER_ID.f, tgt.x, tgt.y); if (c) return c; }
      // Close in for the slam when it is up and the musket is spent.
      if (ready(GUNPOWDER_ID.e) && !loaded && b.dist < 260) b.moveToward(tgt.x, tgt.y, 40);
    }

    if (loaded) {
      if (b.dist < 700) return cast(GUNPOWDER_ID.click, powdered || stunned ? tgt.x : b.aimX, powdered || stunned ? tgt.y : b.aimY);
      return null;
    }
    // Reloading: thrust at anything in bayonet reach, otherwise keep some distance.
    if (b.dist < THRUST_REACH + this.bodyR(tgt) + 6 && this.now >= s.thrustReadyAt) return cast(GUNPOWDER_ID.click, tgt.x, tgt.y);
    if (b.dist < 180 && !ready(GUNPOWDER_ID.e)) {
      const a = Math.atan2(b.self.y - tgt.y, b.self.x - tgt.x) + 0.5;
      b.moveToward(b.self.x + Math.cos(a) * 120, b.self.y + Math.sin(a) * 120, 10);
    }
    return null;
  }
}
