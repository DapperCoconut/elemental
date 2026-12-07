import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, KitObjective, Owner } from './KitModule';
import { MIRROR_GHOUL_TEXT, mirrorElement } from '../mirror';
import { ELEMENT_MAP } from '../ElementRegistry';
import { RENDER_SCALE } from '../../render/SuperSample';
import { playMirrorScreech } from './MirrorScreech';
import {
  CreatureKind, MR, MirrorAvatar, drawClaws, drawCrackLine, drawCreature, drawGhoul, drawGlassShard, drawGooBlob,
  drawHand, drawLeech, drawMirrorCracks, drawMirrorFrame, drawScareFace, drawShadowFigure, drawShadowPool, rnd,
} from './MirrorVisuals';

const BOTH: Owner[] = ['player', 'npc'];
type ColorFn = (base: number) => number;

export const MIRROR_ELEMENT_ID = 'mirror';
export const MIRROR_ID = {
  click: 'mir-flare',
  e: 'mir-slam',
  r: 'mir-leech',
  f: 'mir-swap',
  q: 'mir-fortunes',
};

/** What a registered kit needs beyond the shared adapter: Soul Leech turns the body into another element. */
export interface MirrorExtras {
  applyPlayerElement(id: string): void;
  applyNpcElement(id: string): void;
}

// ── Passive: Shatter Soul ─────────────────────────────────────────────────────
/** The Mirror keeps a quarter of its health (400 → 100). */
const HP_DIVISOR = 4;
const MAX_REVIVES = 3;
const GHOST_MS = 15000;
const GHOST_SPEED = 1.25;
const SHARD_COUNT = 14;

// ── Click: Beyond Flare / Black Claws / command ─────────────────────────────
const FLARE_CD = 1100;
const FLARE_RANGE = 420;
const FLARE_R = 64;
const FLARE_MS = 3200;
const FLARE_TICK = 450;
const FLARE_DMG = 5;
const FLARE_MAX = 3;
const CLAW_CD = 550;
const CLAW_RANGE = 85;
const CLAW_HALF = 0.9;
const CLAW_DMG = 12;
const EMERGED_MULT = 1.5;
const COMMAND_CD = 250;
const RALLY_MS = 2500;

// ── E: Shatter Slam / Screech ─────────────────────────────────────────────────
const SLAM_CD = 10000;
const SLAM_R = 110;
const SLAM_DMG = 14;
const HAND_REACH = 170;
const GRAB_MS = 2400;
const GRAB_PRESSES = 9;
const GRAB_PULL = 45;
const HUSK_DRAG_DMG = 10;
const REALM_MS = 9000;
const REALM_CRITTERS = 7;
const CRITTER_SPEED = 95;
const CRITTER_BITE = 4;
const CRITTER_BITE_CD = 650;
const LIGHT_RANGE = 300;
const LIGHT_HALF = 0.42;
const EXIT_R = 34;
const SCREECH_CD = 9000;
const SCREECH_R = 220;
const SCREECH_DMG = 6;
const FLEE_MS = 2600;

// ── R: Soul Leech / Corrupted Reflections ─────────────────────────────────────
const LEECH_CD = 9000;
const LEECH_SPEED = 560;
const LEECH_RANGE = 520;
const FEED_MS = 3000;
const FEED_TICK = 400;
const FEED_DMG = 2;
const CRAWL_SPEED = 150;
const CRAWL_MS = 12000;
const PICKUP_R = 34;
const PICKUP_HEAL = 8;
const MAX_DOSES = 3;
const INJECT_HOLD = 450;
const SOUL_MS = 6500;
const COPIES_CD = 12000;
const COPIES_MS = 9000;
const COPY_START_R = 260;
const COPY_MAX_R = 330;
const COPY_IN = 55;
const COPY_OUT = 75;
const COPY_LOOK_HALF = 0.55;
const COPY_DMG = 10;

// ── F: Mirrored Positioning / Shard Storm ─────────────────────────────────────
const SWAP_CD = 8000;
const SWAP_TRANSIT = 220;
const SWAP_R = 70;
const SWAP_DMG = 6;
const STORM_CD = 6000;
const STORM_SPEED = 760;
const STORM_TOUCH = 22;
const STORM_DMG = 3;

// ── Q: Bad Fortunes ───────────────────────────────────────────────────────────
const FORTUNE_MS = 12000;
const SPAWN_EVERY = 550;
const MAX_CREATURES = 10;
const GOO_GROW_MS = 2500;
const GOO_SLOW = 0.8;
interface CreatureStats { speed: number; hp: number; range: number; dmg: number; cd: number }
const CREATURE: Record<CreatureKind, CreatureStats> = {
  grinner: { speed: 170, hp: 14, range: 22, dmg: 4, cd: 600 },
  stalker: { speed: 120, hp: 22, range: 55, dmg: 7, cd: 1000 },
  maw: { speed: 85, hp: 34, range: 26, dmg: 12, cd: 1400 },
  watcher: { speed: 100, hp: 18, range: 190, dmg: 6, cd: 1400 },
};
const KINDS: CreatureKind[] = ['grinner', 'grinner', 'stalker', 'maw', 'watcher'];
const TEAR_SPEED = 300;

// ── The great mirror ──────────────────────────────────────────────────────────
const MIRROR_W = 150;
const MIRROR_H = 100;
const MIRROR_HIDE_DEPTH = 9.5;

interface Pt { x: number; y: number }
interface Shard { x: number; y: number; ang: number; len: number; tx: number; ty: number; moving: boolean; hit: Set<Fighter> }
interface Ghost { start: number; until: number }
interface Side {
  hpScaled: boolean;
  lives: number;
  ghost: Ghost | null;
  emerged: boolean;
  shards: Shard[];
  shardX: number;
  shardY: number;
  readyAt: Record<string, number>;
  doses: number;
  soulElement: string | null;
  soul: { until: number; elementId: string } | null;
  fortunes: { until: number; nextSpawn: number; start: number } | null;
  rally: { x: number; y: number; at: number } | null;
  swap: { at: number; tx: number; ty: number } | null;
  hidden: boolean;
  rDownAt: number;
  rInjected: boolean;
  rWasDown: boolean;
}
function makeSide(): Side {
  return {
    hpScaled: false, lives: 0, ghost: null, emerged: false, shards: [], shardX: 0, shardY: 0, readyAt: {},
    doses: 0, soulElement: null, soul: null, fortunes: null, rally: null, swap: null, hidden: false,
    rDownAt: 0, rInjected: false, rWasDown: false,
  };
}
interface Pool { owner: Owner; x: number; y: number; born: number; until: number; nextClaw: number; seed: number }
interface Fx { kind: 'claw' | 'burst' | 'ring' | 'crack' | 'reform'; owner: Owner; x: number; y: number; ang: number; r: number; born: number; ms: number; seed: number }
interface Grab { owner: Owner; victim: Fighter; x: number; y: number; start: number; until: number; have: number; nextBot: number; sim: boolean }
interface Critter { x: number; y: number; seed: number; biteAt: number; goneUntil: number }
interface Realm { owner: Owner; victim: Fighter; exitX: number; exitY: number; start: number; until: number; critters: Critter[]; sim: boolean; x: number; y: number }
interface Leech { owner: Owner; x: number; y: number; vx: number; vy: number; state: 'fly' | 'feed' | 'crawl'; target: Fighter | null; until: number; nextTick: number; travelled: number; fat: number; element: string | null; born: number }
interface Flee { owner: Owner; fx: number; fy: number; until: number }
interface Copy { owner: Owner; victim: Fighter; ang: number; r: number; img: Phaser.GameObjects.Image | null; until: number }
interface Creature { owner: Owner; kind: CreatureKind; x: number; y: number; hp: number; atkAt: number; seed: number; ang: number; born: number }
interface Tear { owner: Owner; x: number; y: number; vx: number; vy: number; born: number }

/**
 * Mirror (element id `mirror`) — a fragile, cracked glass being with a bone flute. A quarter of the
 * usual health, but three deaths that do not stick (Shatter Soul): the body shatters into glass,
 * the Mirror walks as an invisible, invincible black ghoul for 15s (its own screen colour-inverted,
 * shadow figures with red eyes standing round the edge), and black goo oozes out of the great mirror
 * at the top of the arena down to the shards, where it reforms with full health. Every slot has a
 * ghoul version (`MIRROR_GHOUL_TEXT`).
 *
 * The great mirror really reflects: a second camera renders the arena into its frame, flipped
 * about the top wall (`syncMirrorCam`). Soul Leech's drain smears the victim's reflection.
 *
 * Online: the Mirror's own sim decides its hits (attacker-authoritative); things that happen *to*
 * the victim — the grab (mashing Space), the mirror realm (darkness, critters, the exit), the
 * screech's jumpscare and retreat, the corrupted reflections (which watch where the victim looks)
 * — run on the victim's sim from a relay. Relays, all `mrx-`: `gh:x:y` / `rv:x:y` (ghost / reform),
 * `em` (emerged), `grab:x:y`, `esc`, `rlm:1|0`, `scr:x:y`, `cpy`, `sd:n`. Soul Leech's form change rides
 * the arena's element-swap message.
 */
export class MirrorKit implements KitModule {
  readonly id = MIRROR_ELEMENT_ID;
  private api: KitArenaApi & MirrorExtras;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private floorGfx: Phaser.GameObjects.Graphics | null = null;
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private darkGfx: Phaser.GameObjects.Graphics | null = null;
  private frameGfx: Phaser.GameObjects.Graphics | null = null;
  /** Only the mirror camera renders these two: the drained reflections, and the glass's cracks. */
  private smudgeGfx: Phaser.GameObjects.Graphics | null = null;
  private glassGfx: Phaser.GameObjects.Graphics | null = null;
  private scareGfx: Phaser.GameObjects.Graphics | null = null;
  private mashText: Phaser.GameObjects.Text | null = null;
  private mirrorCam: Phaser.Cameras.Scene2D.Camera | null = null;
  private invertFx: Phaser.FX.ColorMatrix | null = null;
  private spaceKey: Phaser.Input.Keyboard.Key | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private pools: Pool[] = [];
  private fx: Fx[] = [];
  private grabs = new Map<Fighter, Grab>();
  private realms = new Map<Fighter, Realm>();
  private leeches: Leech[] = [];
  private flees = new Map<Fighter, Flee>();
  private copies: Copy[] = [];
  private creatures: Creature[] = [];
  private tears: Tear[] = [];
  private soulDrain = new Map<Fighter, number>();
  private slowed = new Set<Fighter>();
  private defiers = new Map<Fighter, () => boolean>();
  private hid = new Set<Fighter>();
  private scareAt = -1e9;
  private realmFadeAt = -1e9;
  private filterTick = 0;
  private barsMode = '';
  private t = 0;

  constructor(api: KitArenaApi & MirrorExtras) {
    this.api = api;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private ownerOfFighter(f: Fighter): Owner | null { return f === this.api.player ? 'player' : f === this.api.npc ? 'npc' : null; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }

  private isMirror(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === MIRROR_ELEMENT_ID : this.api.npcElementId === MIRROR_ELEMENT_ID;
  }

  /** A Mirror, or a Mirror wearing a stolen soul (its element is someone else's for a moment). */
  private mirrorSide(owner: Owner): boolean { return this.isMirror(owner) || !!this.side(owner).soul; }

  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }
  private botDriven(owner: Owner): boolean { return owner === 'npc' && this.simulates('npc'); }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f) && !f.mirrorGhost);
  }

  /** The two duellists — the only bodies the grab, the realm, the screech and the reflections take. */
  private duelist(f: Fighter): boolean { return f === this.api.player || f === this.api.npc; }

  /** True while the owner's body is the ghoul (dead, or hunting someone in the realm). */
  isGhoul(owner: Owner): boolean {
    const s = this.side(owner);
    if (s.ghost) return true;
    for (const r of this.realms.values()) if (r.owner === owner) return true;
    return false;
  }

  private ready(owner: Owner, key: string): boolean { return this.now >= (this.side(owner).readyAt[key] ?? 0); }
  private spend(owner: Owner, key: string, ms: number): void { this.side(owner).readyAt[key] = this.now + ms; }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    if (av instanceof MirrorAvatar) av.flare = 1;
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

  private inRadius(owner: Owner, x: number, y: number, r: number): Fighter[] {
    return this.targetsOf(owner).filter((t) => Math.hypot(t.x - x, t.y - y) <= r + this.bodyR(t));
  }

  private addFx(kind: Fx['kind'], owner: Owner, x: number, y: number, o: Partial<Fx> = {}): void {
    this.fx.push({ kind, owner, x, y, ang: 0, r: 40, born: this.now, ms: 300, seed: Math.random() * 100, ...o });
  }

  /** Whose screen is this? The local player's side reads its own colours inverted while it is a hidden ghoul. */
  private get inverted(): boolean {
    const s = this.side('player');
    return this.mirrorSide('player') && s.hidden && !s.emerged && this.isGhoul('player');
  }
  private ink(c: number): number { return this.inverted ? (0xffffff ^ c) : c; }
  private col(owner: Owner): ColorFn { return (base) => this.ink(this.api.color(owner, base)); }

  // ── Damage ─────────────────────────────────────────────────────────────────

  /** Every hit the Mirror's own sim decides. Returns what landed. */
  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, o: { aoe?: boolean; dot?: boolean } = {}): number {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return 0;
    let dmg = base;
    if (this.side(owner).emerged) dmg *= EMERGED_MULT;
    dmg = Math.max(1, Math.round(dmg));
    t.lastDamageOwner = owner;
    t.lastIncomingDamage = 0;
    t.takeDamage(dmg, { source: this.fighter(owner), sourceX: x, sourceY: y, aoe: o.aoe, fireDot: o.dot });
    return Math.max(0, t.lastIncomingDamage);
  }

  /** A hit decided on the victim's sim (critters, reflections): offline it is an ordinary hit. */
  private victimHurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number): void {
    if (!this.alive(t)) return;
    if (this.simulates(owner)) { this.hurt(owner, t, dmg, x, y); return; }
    if (!this.owns(t)) return;
    t.lastIncomingDamage = 0;
    t.takeDamage(Math.round(dmg), { source: this.fighter(owner), sourceX: x, sourceY: y, netApplied: true });
  }

  // ── Passive: Shatter Soul ──────────────────────────────────────────────────

  private defierFor(f: Fighter, owner: Owner): () => boolean {
    let d = this.defiers.get(f);
    if (!d) {
      d = () => {
        const s = this.side(owner);
        if (!this.mirrorSide(owner) || this.fighter(owner) !== f) return false;
        if (s.ghost) { f.hp = 1; return true; }
        if (s.lives >= MAX_REVIVES) return false;
        this.enterGhost(owner, f.x, f.y);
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
      if (this.mirrorSide(owner) && this.owns(f)) {
        if (f.deathDefier !== mine) f.deathDefier = mine;
        const s = this.side(owner);
        if (!s.hpScaled && f.active) {
          s.hpScaled = true;
          f.setMaxHp(Math.max(1, Math.round(f.maxHp / HP_DIVISOR)));
        }
      } else if (f.deathDefier === mine) {
        f.deathDefier = null;
      }
    }
  }

  private scatterShards(owner: Owner, x: number, y: number): void {
    const s = this.side(owner);
    s.shards = [];
    for (let i = 0; i < SHARD_COUNT; i++) {
      const a = Math.random() * TAU;
      const d = 6 + Math.random() * 30;
      const p = this.clamp(x + Math.cos(a) * d, y + Math.sin(a) * d, 10);
      s.shards.push({ x: x, y: y, ang: Math.random() * TAU, len: 7 + Math.random() * 7, tx: p.x, ty: p.y, moving: true, hit: new Set() });
    }
    s.shardX = x;
    s.shardY = y;
  }

  private enterGhost(owner: Owner, x: number, y: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.lives++;
    if (this.owns(f)) f.hp = 1;
    this.endSoul(owner);
    s.ghost = { start: this.now, until: this.now + GHOST_MS };
    s.emerged = false;
    s.swap = null;
    this.scatterShards(owner, x, y);
    this.addFx('burst', owner, x, y, { r: 60, ms: 500 });
    this.sfx(owner, 'crystal-shatter', x, 0.8, 0.9);
    this.sfx(owner, 'ghost-wail', x, 0.7, 0.5);
    if (owner === 'player') this.send(`mrx-gh:${Math.round(this.mx(x))}:${Math.round(y)}`);
  }

  private revive(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.ghost = null;
    s.emerged = false;
    const p = this.clamp(s.shardX, s.shardY);
    if (this.owns(f) && f.active) {
      f.setPosition(p.x, p.y);
      (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
      f.hp = f.maxHp;
    }
    s.shards = [];
    this.addFx('reform', owner, p.x, p.y, { r: 50, ms: 450 });
    this.sfx(owner, 'crystal-chime', p.x, 0.8, 0.8);
    if (owner === 'player') this.send(`mrx-rv:${Math.round(this.mx(p.x))}:${Math.round(p.y)}`);
  }

  private tickGhosts(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (s.ghost && !this.mirrorSide(owner)) { s.ghost = null; continue; }
      if (!s.ghost) continue;
      if (this.owns(this.fighter(owner)) && now >= s.ghost.until && !s.shards.some((sh) => sh.moving)) this.revive(owner);
    }
  }

  /** Hide / show / untouchable bookkeeping, one place, every frame. */
  private applyBodyStates(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!f) continue;
      const transit = !!s.swap && now - s.swap.at < SWAP_TRANSIT;
      const hidden = this.mirrorSide(owner) && (this.isGhoul(owner) || transit);
      s.hidden = hidden;
      const invisible = hidden && !s.emerged;
      f.mirrorGhost = hidden;
      const body = f.body as Phaser.Physics.Arcade.Body | null;
      if (body) body.checkCollision.none = hidden;
      if (invisible && !this.hid.has(f)) {
        this.hid.add(f);
        f.forceInvisible = true;
        f.setAlpha(0);
      } else if (!invisible && this.hid.has(f)) {
        this.hid.delete(f);
        f.forceInvisible = false;
        f.setAlpha(1);
      }
    }
  }

  // ── Click ──────────────────────────────────────────────────────────────────

  clickReady(owner: Owner): boolean {
    const s = this.side(owner);
    if (s.fortunes) return this.ready(owner, 'cmd');
    return this.isGhoul(owner) ? this.ready(owner, 'claw') : this.ready(owner, 'flare');
  }

  doClick(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    const sim = this.simulates(owner);
    if (sim && !this.clickReady(owner)) return;
    this.flare(owner);
    if (s.fortunes) {
      this.spend(owner, 'cmd', COMMAND_CD);
      s.rally = { x: tx, y: ty, at: this.now };
      this.addFx('ring', owner, tx, ty, { r: 30, ms: 400 });
      if (this.isGhoul(owner)) this.claws(owner, f, tx, ty);
      return;
    }
    if (this.isGhoul(owner)) { this.claws(owner, f, tx, ty); return; }
    this.spend(owner, 'flare', FLARE_CD);
    const d = Math.hypot(tx - f.x, ty - f.y);
    const k = d > FLARE_RANGE ? FLARE_RANGE / d : 1;
    const p = this.clamp(f.x + (tx - f.x) * k, f.y + (ty - f.y) * k);
    const mine = this.pools.filter((pl) => pl.owner === owner);
    if (mine.length >= FLARE_MAX) this.pools.splice(this.pools.indexOf(mine[0]), 1);
    this.pools.push({ owner, x: p.x, y: p.y, born: this.now, until: this.now + FLARE_MS, nextClaw: this.now + 200, seed: Math.random() * 10 });
    this.sfx(owner, 'whistle', f.x, 0.55, 0.45);
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    av?.play('punch', Math.atan2(p.y - f.y, p.x - f.x));
  }

  private claws(owner: Owner, f: Fighter, tx: number, ty: number): void {
    this.spend(owner, 'claw', CLAW_CD);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.addFx('claw', owner, f.x + Math.cos(ang) * 30, f.y + Math.sin(ang) * 30, { ang, r: CLAW_RANGE, ms: 260 });
    this.sfx(owner, 'claw', f.x, 0.8, 0.7);
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d > CLAW_RANGE + this.bodyR(t)) continue;
      if (d > this.bodyR(t) && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - f.y, t.x - f.x) - ang)) > CLAW_HALF) continue;
      this.hurt(owner, t, CLAW_DMG, f.x, f.y);
    }
  }

  private tickPools(): void {
    const now = this.now;
    this.pools = this.pools.filter((p) => now < p.until);
    for (const p of this.pools) {
      if (now < p.nextClaw) continue;
      p.nextClaw = now + FLARE_TICK;
      for (const t of this.inRadius(p.owner, p.x, p.y, FLARE_R)) {
        const ang = Math.random() * TAU;
        this.addFx('claw', p.owner, t.x, t.y, { ang, r: 40, ms: 220 });
        this.hurt(p.owner, t, FLARE_DMG, p.x, p.y, { aoe: true });
        this.sfx(p.owner, 'claw', t.x, 1.2, 0.35);
      }
    }
  }

  // ── E: Shatter Slam / Screech ──────────────────────────────────────────────

  eReady(owner: Owner): boolean { return this.isGhoul(owner) ? this.ready(owner, 'scr') : this.ready(owner, 'slam'); }

  doE(owner: Owner, _tx: number, _ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    if (this.simulates(owner) && !this.eReady(owner)) return;
    this.flare(owner);
    if (this.isGhoul(owner)) { this.screech(owner, f); return; }
    this.spend(owner, 'slam', SLAM_CD);
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    av?.play('slam');
    this.api.scene.cameras.main.shake(180, 0.006);
    this.sfx(owner, 'stone-slam', f.x, 0.8, 0.8);
    this.sfx(owner, 'ice-shatter', f.x, 0.7, 0.6);
    this.addFx('crack', owner, f.x, f.y + 10, { r: SLAM_R, ms: 2600 });
    this.addFx('ring', owner, f.x, f.y, { r: SLAM_R, ms: 350 });
    for (const t of this.inRadius(owner, f.x, f.y, SLAM_R)) this.hurt(owner, t, SLAM_DMG, f.x, f.y, { aoe: true });
    this.api.notifyAoe(f.x, f.y, SLAM_R, owner, SLAM_DMG);
    // The black hand: the nearest enemy in reach is grabbed.
    const victim = this.nearest(this.targetsOf(owner), f.x, f.y, HAND_REACH);
    if (!victim) return;
    if (!this.duelist(victim)) {
      this.hurt(owner, victim, HUSK_DRAG_DMG, f.x, f.y);
      return;
    }
    if (this.grabs.has(victim) || this.realms.has(victim)) return;
    const sim = this.owns(victim);
    this.grabs.set(victim, { owner, victim, x: f.x, y: f.y + 10, start: this.now, until: this.now + GRAB_MS, have: 0, nextBot: this.now + 300, sim });
    this.sfx(owner, 'grapple', victim.x, 0.6, 0.7);
    if (!sim && owner === 'player') this.send(`mrx-grab:${Math.round(this.mx(f.x))}:${Math.round(f.y + 10)}`);
  }

  private tickGrabs(): void {
    const now = this.now;
    for (const [v, g] of [...this.grabs]) {
      if (!this.alive(v)) { this.grabs.delete(v); continue; }
      if (!g.sim) {
        if (now > g.until + 1500) this.grabs.delete(v);
        continue;
      }
      // Pull toward the crack (the player's own velocity hook does the same for the local body).
      if (v !== this.api.player) {
        const d = Math.hypot(g.x - v.x, g.y - v.y);
        const body = v.body as Phaser.Physics.Arcade.Body | null;
        if (d > 8) body?.setVelocity(((g.x - v.x) / d) * GRAB_PULL, ((g.y - v.y) / d) * GRAB_PULL);
        else body?.setVelocity(0, 0);
        // The bot mashes at a rate set by its level.
        if (now >= g.nextBot) {
          const rate = 2 + this.api.npcLevel * 0.65;
          g.nextBot = now + (1000 / rate) * (0.8 + Math.random() * 0.4);
          g.have++;
        }
      } else if (this.spaceKey && Phaser.Input.Keyboard.JustDown(this.spaceKey)) {
        g.have++;
        Sfx.play('ui-click', { volume: 0.3, rate: 0.8 + g.have * 0.05 });
      }
      if (g.have >= GRAB_PRESSES) {
        this.grabs.delete(v);
        this.addFx('burst', g.owner, v.x, v.y, { r: 30, ms: 300 });
        this.sfx(g.owner, 'snap-back', v.x, 1, 0.6);
        if (!this.simulates(g.owner)) this.send('mrx-esc');
        continue;
      }
      if (now >= g.until) {
        this.grabs.delete(v);
        this.openRealm(g.owner, v, g.x, g.y);
      }
    }
  }

  private openRealm(owner: Owner, v: Fighter, x: number, y: number): void {
    const b = this.api.bounds;
    let ex = 0, ey = 0;
    for (let i = 0; i < 20; i++) {
      ex = Phaser.Math.Between(b.left + 60, b.right - 60);
      ey = Phaser.Math.Between(b.top + 150, b.bottom - 60);
      if (Math.hypot(ex - v.x, ey - v.y) > 280) break;
    }
    const critters: Critter[] = [];
    for (let i = 0; i < REALM_CRITTERS; i++) {
      const a = (i / REALM_CRITTERS) * TAU + Math.random() * 0.5;
      const d = 200 + Math.random() * 80;
      const p = this.clamp(v.x + Math.cos(a) * d, v.y + Math.sin(a) * d);
      critters.push({ x: p.x, y: p.y, seed: Math.random() * 10, biteAt: 0, goneUntil: 0 });
    }
    this.realms.set(v, { owner, victim: v, exitX: ex, exitY: ey, start: this.now, until: this.now + REALM_MS, critters, sim: this.owns(v), x, y });
    // The floor shards round the crack are what the ghoul's Shard Storm throws while it hunts.
    const s = this.side(owner);
    if (!s.ghost) this.scatterShards(owner, x, y);
    this.sfx(owner, 'nightmare', v.x, 0.8, 0.8);
    if (v === this.api.player) { this.realmFadeAt = this.now; Sfx.play('fear-breath', { volume: 0.7 }); }
    if (this.owns(v) && !this.simulates(owner)) this.send('mrx-rlm:1');
  }

  private closeRealm(v: Fighter, escaped: boolean): void {
    const r = this.realms.get(v);
    if (!r) return;
    this.realms.delete(v);
    const s = this.side(r.owner);
    if (!s.ghost) s.shards = [];
    if (this.alive(v)) this.addFx('reform', r.owner, v.x, v.y, { r: 40, ms: 400 });
    if (escaped) this.sfx(r.owner, 'crystal-chime', v.x, 1.1, 0.6);
    if (r.sim && !this.simulates(r.owner)) this.send('mrx-rlm:0');
  }

  /** Where the victim's flashlight points. */
  private lookAngle(v: Fighter): number {
    if (v === this.api.player) return Math.atan2(this.api.pointer.worldY - v.y, this.api.pointer.worldX - v.x);
    const body = v.body as Phaser.Physics.Arcade.Body | null;
    if (body && Math.hypot(body.velocity.x, body.velocity.y) > 20) return Math.atan2(body.velocity.y, body.velocity.x);
    return v.facingAngle;
  }

  private lit(v: Fighter, x: number, y: number): boolean {
    const d = Math.hypot(x - v.x, y - v.y);
    if (d < 40) return true;
    if (d > LIGHT_RANGE) return false;
    return Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - v.y, x - v.x) - this.lookAngle(v))) < LIGHT_HALF;
  }

  private tickRealms(dt: number): void {
    const now = this.now;
    for (const [v, r] of [...this.realms]) {
      if (!this.alive(v)) { this.closeRealm(v, false); continue; }
      if (!r.sim) {
        if (now > r.until + 2000) this.realms.delete(v);
        continue;
      }
      if (now >= r.until) { this.closeRealm(v, false); continue; }
      if (Math.hypot(v.x - r.exitX, v.y - r.exitY) < EXIT_R + this.bodyR(v)) { this.closeRealm(v, true); continue; }
      for (const c of r.critters) {
        if (now < c.goneUntil) continue;
        if (c.goneUntil > 0) {
          // Back from being dispelled: somewhere out in the dark behind them.
          c.goneUntil = 0;
          const a = this.lookAngle(v) + Math.PI + (Math.random() - 0.5) * 1.6;
          const p = this.clamp(v.x + Math.cos(a) * 240, v.y + Math.sin(a) * 240);
          c.x = p.x; c.y = p.y;
        }
        if (this.lit(v, c.x, c.y)) {
          c.goneUntil = now + 1200;
          this.addFx('burst', r.owner, c.x, c.y, { r: 16, ms: 260 });
          continue;
        }
        const d = Math.hypot(v.x - c.x, v.y - c.y);
        if (d > 22) {
          const sp = CRITTER_SPEED * (0.85 + rnd(c.seed, 1) * 0.3);
          c.x += ((v.x - c.x) / d) * sp * dt;
          c.y += ((v.y - c.y) / d) * sp * dt;
        } else if (now >= c.biteAt) {
          c.biteAt = now + CRITTER_BITE_CD;
          this.victimHurt(r.owner, v, CRITTER_BITE, c.x, c.y);
          // Hop back after a bite.
          const a = Math.atan2(c.y - v.y, c.x - v.x);
          c.x += Math.cos(a) * 40; c.y += Math.sin(a) * 40;
        }
      }
    }
  }

  private screech(owner: Owner, f: Fighter): void {
    this.spend(owner, 'scr', SCREECH_CD);
    this.addFx('ring', owner, f.x, f.y, { r: SCREECH_R, ms: 600 });
    this.api.scene.cameras.main.shake(260, 0.01);
    for (const t of this.inRadius(owner, f.x, f.y, SCREECH_R)) {
      this.hurt(owner, t, SCREECH_DMG, f.x, f.y, { aoe: true });
      if (this.duelist(t)) this.applyFlee(owner, t, f.x, f.y);
    }
    // Everyone hears it; the one it was aimed at hears it in their bones (the jumpscare).
    const victimLocal = this.ownerOfFighter(this.api.player) !== owner && Math.hypot(this.api.player.x - f.x, this.api.player.y - f.y) <= SCREECH_R + 20;
    if (!victimLocal) {
      playMirrorScreech(owner === 'player' ? 0.5 : 0.35, (f.x / this.api.width - 0.5) * 1.2);
      this.sfx(owner, 'screech', f.x, 0.7, 0.5);
    }
    if (owner === 'player' && this.online) {
      const t = this.api.npc;
      if (this.alive(t) && Math.hypot(t.x - f.x, t.y - f.y) <= SCREECH_R + this.bodyR(t)) this.send(`mrx-scr:${Math.round(this.mx(f.x))}:${Math.round(f.y)}`);
    }
  }

  private applyFlee(owner: Owner, t: Fighter, x: number, y: number): void {
    if (!this.owns(t)) return;
    if (!t.unstoppable) this.flees.set(t, { owner, fx: x, fy: y, until: this.now + FLEE_MS });
    if (t === this.api.player) this.jumpscare();
  }

  private jumpscare(): void {
    this.scareAt = this.now;
    playMirrorScreech(1, 0);
    Sfx.play('fear-jumpscare', { volume: 1, force: true });
    this.api.scene.cameras.main.shake(520, 0.025);
  }

  private tickFlees(): void {
    const now = this.now;
    for (const [t, fl] of [...this.flees]) {
      if (!this.alive(t) || now >= fl.until) {
        this.flees.delete(t);
        if (this.alive(t) && t !== this.api.player) (t.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
        continue;
      }
      if (t === this.api.player) continue;
      const d = Math.max(1, Math.hypot(t.x - fl.fx, t.y - fl.fy));
      const sp = 240 * this.api.speedMultOf(t);
      (t.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(((t.x - fl.fx) / d) * sp, ((t.y - fl.fy) / d) * sp);
    }
  }

  // ── R: Soul Leech / Corrupted Reflections ──────────────────────────────────

  rReady(owner: Owner): boolean { return this.isGhoul(owner) ? this.ready(owner, 'cpy') : this.ready(owner, 'leech'); }

  doR(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    if (this.simulates(owner) && !this.rReady(owner)) return;
    this.flare(owner);
    if (this.isGhoul(owner)) { this.summonCopies(owner, f); return; }
    this.spend(owner, 'leech', LEECH_CD);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.leeches.push({
      owner, x: f.x + Math.cos(ang) * 22, y: f.y + Math.sin(ang) * 22, vx: Math.cos(ang) * LEECH_SPEED, vy: Math.sin(ang) * LEECH_SPEED,
      state: 'fly', target: null, until: 0, nextTick: 0, travelled: 0, fat: 0, element: null, born: this.now,
    });
    this.sfx(owner, 'slime-splat', f.x, 0.7, 0.5);
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    av?.play('punch', ang);
  }

  private tickLeeches(dt: number): void {
    const now = this.now;
    for (let i = this.leeches.length - 1; i >= 0; i--) {
      const l = this.leeches[i];
      const me = this.fighter(l.owner);
      if (l.state === 'fly') {
        l.x += l.vx * dt; l.y += l.vy * dt;
        l.travelled += Math.hypot(l.vx, l.vy) * dt;
        const hit = this.targetsOf(l.owner).find((t) => Math.hypot(t.x - l.x, t.y - l.y) < this.bodyR(t) + 10);
        if (hit) {
          l.state = 'feed'; l.target = hit; l.until = now + FEED_MS; l.nextTick = now + FEED_TICK;
          l.element = hit.element?.id ?? null;
          this.sfx(l.owner, 'dark-drain', hit.x, 0.8, 0.6);
        } else if (l.travelled > LEECH_RANGE || !this.api.bounds.contains(l.x, l.y)) {
          const p = this.clamp(l.x, l.y);
          l.x = p.x; l.y = p.y;
          l.state = 'crawl'; l.until = now + CRAWL_MS;
        }
      } else if (l.state === 'feed') {
        const t = l.target;
        if (!this.alive(t) || t.mirrorGhost) { l.state = 'crawl'; l.until = now + CRAWL_MS; continue; }
        l.x = t.x + 10; l.y = t.y - 6;
        if (now >= l.nextTick) {
          l.nextTick = now + FEED_TICK;
          this.hurt(l.owner, t, FEED_DMG, l.x, l.y, { dot: true });
          l.fat = Math.min(1, l.fat + FEED_TICK / FEED_MS);
        }
        if (now >= l.until) { l.state = 'crawl'; l.until = now + CRAWL_MS; this.sfx(l.owner, 'slime-splat', l.x, 0.9, 0.4); }
      } else {
        if (now >= l.until) { this.leeches.splice(i, 1); continue; }
        if (!this.alive(me) || this.isGhoul(l.owner)) continue;
        const d = Math.hypot(me.x - l.x, me.y - l.y);
        if (d < PICKUP_R + this.bodyR(me) * 0.5) {
          this.leeches.splice(i, 1);
          this.pickUp(l.owner, l);
          continue;
        }
        l.x += ((me.x - l.x) / d) * CRAWL_SPEED * dt;
        l.y += ((me.y - l.y) / d) * CRAWL_SPEED * dt;
      }
    }
  }

  private pickUp(owner: Owner, l: Leech): void {
    const me = this.fighter(owner);
    if (l.fat < 0.5 || !l.target) return;
    const s = this.side(owner);
    s.doses = Math.min(MAX_DOSES, s.doses + 1);
    if (l.element) s.soulElement = l.element;
    if (this.owns(me)) me.heal(PICKUP_HEAL);
    const lvl = Math.min(3, (this.soulDrain.get(l.target) ?? 0) + 1);
    this.soulDrain.set(l.target, lvl);
    if (owner === 'player' && l.target === this.api.npc) this.send(`mrx-sd:${lvl}`);
    this.sfx(owner, 'potion-drink', me.x, 0.7, 0.6);
    this.addFx('ring', owner, me.x, me.y, { r: 26, ms: 300 });
  }

  /** The element a dose would turn the Mirror into, or null when it cannot be worn. */
  private soulTarget(owner: Owner): string | null {
    const el = this.side(owner).soulElement;
    if (!el || el === MIRROR_ELEMENT_ID || el === 'quantum' || !ELEMENT_MAP[el]) return null;
    return el;
  }

  canInject(owner: Owner): boolean {
    const s = this.side(owner);
    return s.doses > 0 && !s.soul && !this.isGhoul(owner) && this.alive(this.fighter(owner));
  }

  /** Hold R: inject a dose and become a shadow of their element for a few seconds. */
  inject(owner: Owner): void {
    if (!this.canInject(owner)) return;
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.doses--;
    const el = this.soulTarget(owner);
    this.sfx(owner, 'dark-drain', f.x, 0.6, 0.8);
    this.addFx('burst', owner, f.x, f.y, { r: 46, ms: 450 });
    if (!el) {
      // Nothing that can be worn (a Mirror's soul, a husk's): it is swallowed whole instead.
      if (this.owns(f)) f.heal(25);
      return;
    }
    s.soul = { until: this.now + SOUL_MS, elementId: el };
    if (owner === 'player') this.api.applyPlayerElement(el);
    else if (this.botDriven('npc')) this.api.applyNpcElement(el);
  }

  private endSoul(owner: Owner): void {
    const s = this.side(owner);
    if (!s.soul) return;
    s.soul = null;
    if (owner === 'player') { if (this.api.elementId !== MIRROR_ELEMENT_ID) this.api.applyPlayerElement(MIRROR_ELEMENT_ID); }
    else if (this.botDriven('npc') && this.api.npcElementId !== MIRROR_ELEMENT_ID) this.api.applyNpcElement(MIRROR_ELEMENT_ID);
    const f = this.fighter(owner);
    if (f) this.addFx('burst', owner, f.x, f.y, { r: 36, ms: 350 });
  }

  private tickSouls(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (s.soul && (this.now >= s.soul.until || !this.alive(this.fighter(owner)))) this.endSoul(owner);
    }
  }

  private summonCopies(owner: Owner, f: Fighter): void {
    const victim = this.nearest(this.targetsOf(owner).filter((t) => this.duelist(t)), f.x, f.y, 700);
    if (!victim) return;
    this.spend(owner, 'cpy', COPIES_CD);
    this.sfx(owner, 'ghost-wail', victim.x, 1.2, 0.6);
    if (this.owns(victim)) this.spawnCopies(owner, victim);
    else if (owner === 'player') this.send('mrx-cpy');
  }

  private spawnCopies(owner: Owner, victim: Fighter): void {
    for (const c of this.copies.filter((x) => x.victim === victim)) c.img?.destroy();
    this.copies = this.copies.filter((x) => x.victim !== victim);
    const tex = `elem-${victim.element?.id ?? ''}`;
    const scene = this.api.scene;
    const a0 = Math.random() * TAU;
    for (let i = 0; i < 3; i++) {
      const img = scene.textures.exists(tex) ? scene.add.image(victim.x, victim.y, tex).setDepth(4.9).setTint(0x101014).setAlpha(0.92) : null;
      this.copies.push({ owner, victim, ang: a0 + (i / 3) * TAU, r: COPY_START_R, img, until: this.now + COPIES_MS });
    }
  }

  private tickCopies(dt: number): void {
    const now = this.now;
    for (let i = this.copies.length - 1; i >= 0; i--) {
      const c = this.copies[i];
      const v = c.victim;
      if (now >= c.until || !this.alive(v)) { c.img?.destroy(); this.copies.splice(i, 1); continue; }
      const x = v.x + Math.cos(c.ang) * c.r, y = v.y + Math.sin(c.ang) * c.r;
      const watched = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - v.y, x - v.x) - this.lookAngle(v))) < COPY_LOOK_HALF;
      c.r = Phaser.Math.Clamp(c.r + (watched ? COPY_OUT : -COPY_IN) * dt, 0, COPY_MAX_R);
      c.ang += dt * 0.25;
      const cx = v.x + Math.cos(c.ang) * c.r, cy = v.y + Math.sin(c.ang) * c.r;
      if (c.img) {
        c.img.setPosition(cx, cy);
        c.img.setAlpha(watched ? 0.55 : 0.92);
        c.img.setScale(watched ? 0.95 : 1.05 + Math.sin(this.t * 9 + i) * 0.04);
      }
      if (c.r < this.bodyR(v) + 12) {
        this.victimHurt(c.owner, v, COPY_DMG, cx, cy);
        this.addFx('claw', c.owner, v.x, v.y, { ang: c.ang + Math.PI, r: 40, ms: 260 });
        this.sfx(c.owner, 'claw', v.x, 0.7, 0.6);
        c.img?.destroy();
        this.copies.splice(i, 1);
      }
    }
  }

  // ── F: Mirrored Positioning / Shard Storm ──────────────────────────────────

  fReady(owner: Owner): boolean { return this.isGhoul(owner) ? this.ready(owner, 'storm') : this.ready(owner, 'swap'); }

  /** Where Mirrored Positioning would put the owner: across the middle of the arena. */
  mirrorPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    const b = this.api.bounds;
    return this.clamp(b.left + b.right - f.x, f.y);
  }

  doF(owner: Owner, _tx: number, _ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    if (this.simulates(owner) && !this.fReady(owner)) return;
    this.flare(owner);
    if (this.isGhoul(owner)) { this.storm(owner, f); return; }
    this.spend(owner, 'swap', SWAP_CD);
    const p = this.mirrorPoint(owner);
    this.side(owner).swap = { at: this.now, tx: p.x, ty: p.y };
    this.addFx('burst', owner, f.x, f.y, { r: 50, ms: 380 });
    this.sfx(owner, 'crystal-shatter', f.x, 1.1, 0.7);
    for (const t of this.inRadius(owner, f.x, f.y, SWAP_R)) this.hurt(owner, t, SWAP_DMG, f.x, f.y, { aoe: true });
  }

  private tickSwaps(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.swap || now - s.swap.at < SWAP_TRANSIT) continue;
      const f = this.fighter(owner);
      const { tx, ty } = s.swap;
      s.swap = null;
      if (!this.alive(f)) continue;
      if (this.owns(f)) {
        f.setPosition(tx, ty);
        (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
      }
      this.addFx('reform', owner, tx, ty, { r: 50, ms: 380 });
      this.sfx(owner, 'crystal-chime', tx, 1, 0.6);
      for (const t of this.inRadius(owner, tx, ty, SWAP_R)) this.hurt(owner, t, SWAP_DMG, tx, ty, { aoe: true });
    }
  }

  private storm(owner: Owner, f: Fighter): void {
    const s = this.side(owner);
    if (!s.shards.length) return;
    this.spend(owner, 'storm', STORM_CD);
    for (const sh of s.shards) {
      sh.tx = f.x + (Math.random() - 0.5) * 40;
      sh.ty = f.y + (Math.random() - 0.5) * 40;
      sh.moving = true;
      sh.hit.clear();
    }
    s.shardX = f.x;
    s.shardY = f.y;
    this.sfx(owner, 'ice-shatter', f.x, 1.2, 0.7);
  }

  private tickShards(dt: number): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      for (const sh of s.shards) {
        if (!sh.moving) continue;
        const d = Math.hypot(sh.tx - sh.x, sh.ty - sh.y);
        const step = STORM_SPEED * dt;
        if (d <= step) { sh.x = sh.tx; sh.y = sh.ty; sh.moving = false; continue; }
        sh.x += ((sh.tx - sh.x) / d) * step;
        sh.y += ((sh.ty - sh.y) / d) * step;
        sh.ang += dt * 14;
        for (const t of this.targetsOf(owner)) {
          if (sh.hit.has(t) || Math.hypot(t.x - sh.x, t.y - sh.y) > STORM_TOUCH + this.bodyR(t) * 0.6) continue;
          sh.hit.add(t);
          this.hurt(owner, t, STORM_DMG, sh.x, sh.y);
        }
      }
    }
  }

  // ── Q: Bad Fortunes ────────────────────────────────────────────────────────

  doQ(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    const now = this.now;
    s.fortunes = { until: now + FORTUNE_MS, nextSpawn: now + 400, start: now };
    s.rally = null;
    this.flare(owner);
    this.api.scene.cameras.main.shake(300, 0.008);
    this.sfx(owner, 'crystal-shatter', this.api.bounds.centerX, 0.5, 1);
    this.sfx(owner, 'nightmare', this.api.bounds.centerX, 0.7, 0.8);
    // A dead Mirror's ghoul crawls out through the glass into the real world.
    if (s.ghost) {
      s.emerged = true;
      const p = this.mirrorMouth();
      if (this.owns(f)) { f.setPosition(p.x, p.y + 20); (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0); }
      this.addFx('burst', owner, p.x, p.y, { r: 60, ms: 500 });
    }
  }

  private mirrorRect(): { x: number; y: number; w: number; h: number } {
    const b = this.api.bounds;
    return { x: b.centerX - MIRROR_W / 2, y: b.top + 14, w: MIRROR_W, h: MIRROR_H };
  }
  private mirrorMouth(): Pt { const r = this.mirrorRect(); return { x: r.x + r.w / 2, y: r.y + r.h + 12 }; }

  private tickFortunes(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.fortunes) continue;
      if (now >= s.fortunes.until || !this.mirrorSide(owner)) {
        s.fortunes = null;
        s.rally = null;
        for (const c of this.creatures) if (c.owner === owner) this.addFx('burst', owner, c.x, c.y, { r: 18, ms: 300 });
        this.creatures = this.creatures.filter((c) => c.owner !== owner);
        continue;
      }
      if (now >= s.fortunes.nextSpawn && this.creatures.filter((c) => c.owner === owner).length < MAX_CREATURES) {
        s.fortunes.nextSpawn = now + SPAWN_EVERY;
        const kind = KINDS[Math.floor(Math.random() * KINDS.length)];
        const p = this.mirrorMouth();
        this.creatures.push({ owner, kind, x: p.x + (Math.random() - 0.5) * 60, y: p.y, hp: CREATURE[kind].hp, atkAt: now + 400, seed: Math.random() * 10, ang: Math.PI / 2, born: now });
      }
    }
    // Creatures.
    for (let i = this.creatures.length - 1; i >= 0; i--) {
      const c = this.creatures[i];
      if (c.hp <= 0) { this.addFx('burst', c.owner, c.x, c.y, { r: 18, ms: 300 }); this.creatures.splice(i, 1); continue; }
      const st = CREATURE[c.kind];
      const s = this.side(c.owner);
      const targets = this.targetsOf(c.owner);
      const rally = s.rally && now - s.rally.at < RALLY_MS ? s.rally : null;
      const tgt = rally ? (this.nearest(targets, rally.x, rally.y, 160) ?? null) : this.nearest(targets, c.x, c.y);
      const gx = tgt ? tgt.x : rally ? rally.x : c.x;
      const gy = tgt ? tgt.y : rally ? rally.y : c.y;
      const d = Math.hypot(gx - c.x, gy - c.y);
      const keep = c.kind === 'watcher' && tgt ? 150 : tgt ? st.range * 0.6 : 10;
      if (d > keep) {
        c.ang = Math.atan2(gy - c.y, gx - c.x);
        c.x += Math.cos(c.ang) * st.speed * dt;
        c.y += Math.sin(c.ang) * st.speed * dt;
      }
      const p = this.clamp(c.x, c.y, 12);
      c.x = p.x; c.y = p.y;
      if (tgt && d <= st.range + this.bodyR(tgt) && now >= c.atkAt) {
        c.atkAt = now + st.cd;
        if (c.kind === 'watcher') {
          const a = Math.atan2(tgt.y - c.y, tgt.x - c.x);
          this.tears.push({ owner: c.owner, x: c.x, y: c.y, vx: Math.cos(a) * TEAR_SPEED, vy: Math.sin(a) * TEAR_SPEED, born: now });
        } else {
          this.hurt(c.owner, tgt, st.dmg, c.x, c.y);
          this.addFx('claw', c.owner, tgt.x, tgt.y, { ang: c.ang, r: c.kind === 'maw' ? 44 : 30, ms: 220 });
          if (Math.random() < 0.4) this.sfx(c.owner, c.kind === 'maw' ? 'trap-snap' : 'claw', tgt.x, 1.2, 0.35);
        }
      }
    }
    // Black tears.
    for (let i = this.tears.length - 1; i >= 0; i--) {
      const tr = this.tears[i];
      tr.x += tr.vx * dt; tr.y += tr.vy * dt;
      const hit = this.targetsOf(tr.owner).find((t) => Math.hypot(t.x - tr.x, t.y - tr.y) < this.bodyR(t) + 5);
      if (hit) { this.hurt(tr.owner, hit, CREATURE.watcher.dmg, tr.x, tr.y); this.tears.splice(i, 1); continue; }
      if (now - tr.born > 1600 || !this.api.bounds.contains(tr.x, tr.y)) this.tears.splice(i, 1);
    }
  }

  /** The goo flood's reach from the mirror, 0 when no flood. */
  private gooRadius(owner: Owner): number {
    const f = this.side(owner).fortunes;
    if (!f) return 0;
    const k = Math.min(1, (this.now - f.start) / GOO_GROW_MS);
    const left = (f.until - this.now) / 600;
    return 1200 * k * Math.min(1, Math.max(0, left));
  }

  private tickSlows(): void {
    const next = new Set<Fighter>();
    const m = this.mirrorMouth();
    for (const owner of BOTH) {
      const r = this.gooRadius(owner);
      if (r <= 0) continue;
      for (const t of this.targetsOf(owner)) if (Math.hypot(t.x - m.x, t.y - m.y) < r) next.add(t);
    }
    for (const f of this.slowed) if (!next.has(f)) f.mirrorSlowMult = 1;
    for (const f of next) f.mirrorSlowMult = GOO_SLOW;
    this.slowed = next;
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.slowed) f.mirrorSlowMult = 1;
    for (const f of this.hid) { f.forceInvisible = false; if (f.active) f.setAlpha(1); }
    for (const [f, d] of this.defiers) if (f.deathDefier === d) f.deathDefier = null;
    for (const owner of BOTH) {
      const f = this.fighter(owner) as Fighter | undefined;
      if (f) {
        f.mirrorGhost = false;
        f.mirrorSlowMult = 1;
        const body = f.body as Phaser.Physics.Arcade.Body | null;
        if (body) body.checkCollision.none = false;
      }
    }
    for (const c of this.copies) c.img?.destroy();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.pools = [];
    this.fx = [];
    this.grabs.clear();
    this.realms.clear();
    this.leeches = [];
    this.flees.clear();
    this.copies = [];
    this.creatures = [];
    this.tears = [];
    this.soulDrain.clear();
    this.slowed.clear();
    this.defiers.clear();
    this.hid.clear();
    this.scareAt = -1e9;
    this.realmFadeAt = -1e9;
    this.barsMode = '';
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.floorGfx, this.groundGfx, this.airGfx, this.darkGfx, this.frameGfx, this.smudgeGfx, this.glassGfx, this.scareGfx]) g?.destroy();
    this.floorGfx = this.groundGfx = this.airGfx = this.darkGfx = this.frameGfx = this.smudgeGfx = this.glassGfx = this.scareGfx = null;
    this.mashText?.destroy();
    this.mashText = null;
    this.dropMirrorCam();
    this.setInvert(false);
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.floorGfx) this.floorGfx = scene.add.graphics().setDepth(2.6);
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.4);
    if (!this.darkGfx) this.darkGfx = scene.add.graphics().setDepth(15);
    if (!this.frameGfx) this.frameGfx = scene.add.graphics().setDepth(9.6);
    if (!this.scareGfx) this.scareGfx = scene.add.graphics().setDepth(5000).setScrollFactor(0);
    if (!this.spaceKey) this.spaceKey = scene.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE, false) ?? null;
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new MirrorAvatar(this.api.scene, (c) => this.api.color(owner, c));
  }

  private ensureAvatars(): void {
    if (this.isMirror('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isMirror('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isMirror('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isMirror('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
      if (!av) continue;
      const f = this.fighter(owner);
      const s = this.side(owner);
      if (av instanceof MirrorAvatar) {
        av.cracks = s.lives;
        av.soul = s.doses / MAX_DOSES;
      }
      av.setFacing(this.aimAngle(owner));
      av.setMastered(false);
      const show = this.alive(f) && !s.hidden;
      av.update(delta, f?.x ?? 0, f?.y ?? 0, show ? (f.forceInvisible ? 0 : f.alpha) : 0);
    }
  }

  private anyMirror(): boolean { return BOTH.some((o) => this.mirrorSide(o)); }

  private idle(): boolean {
    if (this.anyMirror()) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !(this.pools.length || this.fx.length || this.grabs.size || this.realms.size || this.leeches.length || this.flees.size
      || this.copies.length || this.creatures.length || this.slowed.size || this.hid.size || this.soulDrain.size);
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
    this.tickSouls();
    this.tickGhosts();
    this.tickSwaps();
    this.applyBodyStates();
    this.tickPools();
    this.tickGrabs();
    this.tickRealms(dt);
    this.tickFlees();
    this.tickLeeches(dt);
    this.tickCopies(dt);
    this.tickShards(dt);
    this.tickFortunes(dt);
    this.tickSlows();
    this.handleHeldR();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.setInvert(this.inverted);
    this.relabelBars();
    this.draw();
    this.syncMirrorCam();
    this.updateAvatars(delta);
  }

  /** The tray: ghoul names while a ghoul, the stolen element's names while wearing a soul. */
  private relabelBars(): void {
    const s = this.side('player');
    const mode = s.soul ? `soul:${s.soul.elementId}` : this.mirrorSide('player') && this.isGhoul('player') ? 'ghoul' : this.mirrorSide('player') ? 'mirror' : '';
    if (mode === this.barsMode) return;
    this.barsMode = mode;
    if (!mode) return;
    const own = mirrorElement.abilities;
    const stolen = s.soul ? ELEMENT_MAP[s.soul.elementId]?.abilities ?? [] : [];
    this.api.abilityBars.forEach((bar) => {
      const ab = own.find((a) => a.id === bar.abilityId);
      if (!ab) return;
      if (mode === 'ghoul') {
        const g = MIRROR_GHOUL_TEXT[ab.id];
        if (g) { bar.lbl?.setText(`${ab.displayKey}  ${g.name}`); bar.desc?.setText(g.description); }
      } else if (s.soul) {
        const st = stolen.find((a) => a.displayKey === ab.displayKey);
        if (st) { bar.lbl?.setText(`${ab.displayKey}  ${st.name}`); bar.desc?.setText(st.description); }
      } else {
        bar.lbl?.setText(`${ab.displayKey}  ${ab.name}`);
        bar.desc?.setText(ab.description);
      }
    });
  }

  // ── Screen effects ─────────────────────────────────────────────────────────

  private setInvert(on: boolean): void {
    const scene = this.api.scene;
    if (scene.sys.renderer?.type !== Phaser.WEBGL) return;
    const main = scene.cameras?.main;
    if (!main) return;
    if (on && !this.invertFx) {
      this.invertFx = main.postFX.addColorMatrix();
      this.invertFx.negative();
    } else if (!on && this.invertFx) {
      try { main.postFX.remove(this.invertFx as unknown as Phaser.FX.Controller); } catch { /* gone */ }
      this.invertFx = null;
    }
  }

  /**
   * The great mirror's reflection: a camera over the glass that renders the arena flipped about the
   * top wall. Phaser's camera matrix (patched 2× by SuperSample) is T(x+ox) · Z(zx, zy) · T(−ox) · S(2);
   * with zy negative and the scroll set from the arena's centre, the top wall lands on the glass's
   * bottom edge and the far wall on its top.
   */
  private syncMirrorCam(): void {
    const scene = this.api.scene;
    if (!this.anyMirror() || scene.sys.renderer?.type !== Phaser.WEBGL) { this.dropMirrorCam(); return; }
    const r = this.mirrorRect();
    const b = this.api.bounds;
    const S = RENDER_SCALE;
    if (!this.mirrorCam) {
      this.mirrorCam = scene.cameras.add(r.x * S, r.y * S, r.w * S, r.h * S, false, 'mirror-glass');
      this.mirrorCam.setBackgroundColor(0x2a3038);
      this.mirrorCam.disableCull = true;
      try {
        const cm = this.mirrorCam.postFX.addColorMatrix();
        cm.saturate(-0.35);
        cm.brightness(1.08, true);
      } catch { /* no FX pipeline */ }
      this.smudgeGfx = scene.add.graphics().setDepth(9);
      this.glassGfx = scene.add.graphics().setDepth(9.4);
      for (const g of [this.smudgeGfx, this.glassGfx]) g.cameraFilter |= scene.cameras.main.id;
    }
    const cam = this.mirrorCam;
    cam.zoomX = r.w / b.width;
    cam.zoomY = -r.h / b.height;
    cam.setScroll(b.centerX - r.w / 2, b.centerY - r.h / 2);
    // Keep the HUD, the frame and the screen overlays out of the glass.
    if (++this.filterTick % 6 === 1) {
      const bit = cam.id;
      const own = new Set<unknown>([this.frameGfx, this.darkGfx, this.scareGfx, this.mashText]);
      for (const o of scene.children.list) {
        const d = (o as unknown as { depth?: number }).depth ?? 0;
        const sf = (o as unknown as { scrollFactorX?: number }).scrollFactorX ?? 1;
        if (own.has(o) || (d >= MIRROR_HIDE_DEPTH && o !== this.smudgeGfx && o !== this.glassGfx) || sf === 0) o.cameraFilter |= bit;
        else o.cameraFilter &= ~bit;
      }
      if (this.smudgeGfx) this.smudgeGfx.cameraFilter &= ~bit;
      if (this.glassGfx) this.glassGfx.cameraFilter &= ~bit;
    }
    // The glass overlay is drawn in glass coordinates; this transform maps them into the world so
    // the flipped camera puts them back where they were drawn.
    const sx = b.width / r.w, sy = b.height / r.h;
    const mcx = r.x + r.w / 2, mcy = r.y + r.h / 2;
    const gg = this.glassGfx!;
    gg.setPosition(b.centerX - mcx * sx, b.centerY + mcy * sy);
    gg.setScale(sx, -sy);
    gg.clear();
    const shatter = BOTH.reduce((m, o) => Math.max(m, this.side(o).fortunes ? 1 : 0), 0);
    const gooK = BOTH.reduce((m, o) => {
      const gh = this.side(o).ghost;
      return gh ? Math.max(m, Math.min(1, (this.now - gh.start) / GHOST_MS)) : m;
    }, 0);
    drawMirrorCracks(gg, r.x, r.y, r.w, r.h, shatter, gooK, this.t);
    // Drained souls: their reflection fogs over, then is gone.
    const sg = this.smudgeGfx!;
    sg.clear();
    for (const [f, lvl] of this.soulDrain) {
      if (!this.alive(f)) continue;
      const a = lvl >= 3 ? 1 : lvl === 2 ? 0.7 : 0.4;
      for (let i = 0; i < 5; i++) {
        sg.fillStyle(0x6f7a86, a * 0.6);
        sg.fillCircle(f.x + Math.sin(this.t * 2 + i * 1.3) * 10, f.y + Math.cos(this.t * 1.7 + i) * 10, 26 + i * 4);
      }
      if (lvl >= 3) { sg.fillStyle(0x2a3038, 1); sg.fillCircle(f.x, f.y, 34); }
    }
  }

  private dropMirrorCam(): void {
    if (!this.mirrorCam) return;
    const scene = this.api.scene;
    const bit = this.mirrorCam.id;
    for (const o of scene.children?.list ?? []) o.cameraFilter &= ~bit;
    try { scene.cameras?.remove(this.mirrorCam, true); } catch { /* gone */ }
    this.mirrorCam = null;
    this.smudgeGfx?.destroy(); this.smudgeGfx = null;
    this.glassGfx?.destroy(); this.glassGfx = null;
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const fg = this.floorGfx!, gg = this.groundGfx!, ag = this.airGfx!, dg = this.darkGfx!, frame = this.frameGfx!, sc = this.scareGfx!;
    fg.clear(); gg.clear(); ag.clear(); dg.clear(); frame.clear(); sc.clear();
    const now = this.now;
    const t = this.t;
    const b = this.api.bounds;
    const inv = this.inverted;
    const black = this.ink(MR.shadow);
    const mouth = this.mirrorMouth();

    // The mirror realm's watchers: only the ghoul's own screen sees them.
    if (inv) {
      for (let i = 0; i < 9; i++) {
        const side = i % 3;
        const x = side === 0 ? b.left + 24 + (i * 37) % 60 : side === 1 ? b.right - 24 - (i * 41) % 60 : b.left + 80 + ((i * 173) % (b.width - 160));
        const y = side === 2 ? b.bottom - 6 : b.top + 140 + ((i * 97) % (b.height - 160));
        drawShadowFigure(fg, x, y, 70 + (i % 4) * 14, t, i * 1.7, 0.9, black, this.ink(MR.red));
      }
    }

    // Bad Fortunes: the goo flood.
    for (const owner of BOTH) {
      const r = this.gooRadius(owner);
      if (r <= 0) continue;
      for (let i = 0; i < 70; i++) {
        const x = b.left + rnd(3, i) * b.width;
        const y = b.top + rnd(5, i) * b.height;
        const d = Math.hypot(x - mouth.x, y - mouth.y);
        if (d > r) continue;
        drawGooBlob(fg, x, y, 26 + rnd(7, i) * 30, t, 0.55, black, this.ink(MR.gooLit));
      }
      fg.fillStyle(black, 0.25);
      fg.fillCircle(mouth.x, mouth.y, Math.min(r, 1400));
    }

    // Shadow pools.
    for (const p of this.pools) {
      const k = Math.min(1, (now - p.born) / 200) * Math.min(1, (p.until - now) / 300);
      drawShadowPool(gg, p.x, p.y, FLARE_R, t, k, p.seed, this.col(p.owner));
    }

    // Ghost goo and shards.
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (s.ghost) {
        const k = Math.min(1, (now - s.ghost.start) / GHOST_MS);
        const ex = mouth.x + (s.shardX - mouth.x) * k, ey = mouth.y + (s.shardY - mouth.y) * k;
        gg.lineStyle(9, black, 0.92);
        const segs = 14;
        let px = mouth.x, py = mouth.y - 12;
        for (let i = 1; i <= segs; i++) {
          const kk = i / segs;
          const wx = mouth.x + (ex - mouth.x) * kk + Math.sin(t * 2 + kk * 9) * 6 * (1 - kk);
          const wy = mouth.y + (ey - mouth.y) * kk;
          gg.lineBetween(px, py, wx, wy);
          px = wx; py = wy;
        }
        drawGooBlob(gg, ex, ey, 9 + k * 6, t, 0.95, black, this.ink(MR.gooLit));
      }
      for (const sh of s.shards) drawGlassShard(gg, sh.x, sh.y, sh.ang, sh.len, 0.95, this.col(owner));
    }

    // Leeches.
    for (const l of this.leeches) drawLeech(ag, l.x, l.y, Math.atan2(l.vy, l.vx) + (l.state === 'crawl' ? Math.sin(t * 6) * 0.3 : 0), t, 1, l.fat, this.col(l.owner));

    // Grabs: the black hand.
    for (const g of this.grabs.values()) {
      const v = g.victim;
      const k = Math.min(1, (now - g.start) / 300);
      drawCrackLine(gg, g.x, g.y, 0, 50, 2, this.ink(MR.crack), 0.9, 3);
      drawCrackLine(gg, g.x, g.y, Math.PI, 50, 5, this.ink(MR.crack), 0.9, 3);
      drawHand(ag, g.x, g.y, Math.atan2(v.y - g.y, v.x - g.x), k, 0.8, 1, this.col(g.owner));
      ag.lineStyle(10, black, 0.9);
      ag.lineBetween(g.x, g.y, v.x, v.y);
    }

    // Copies' red eyes.
    for (const c of this.copies) {
      if (!c.img) continue;
      ag.fillStyle(this.ink(MR.red), 1);
      ag.fillCircle(c.img.x - 5, c.img.y - 4, 2);
      ag.fillCircle(c.img.x + 5, c.img.y - 4, 2);
    }

    // Creatures and tears.
    for (const c of this.creatures) {
      const k = Math.min(1, (now - c.born) / 250);
      drawCreature(ag, c.kind, c.x, c.y, c.ang, t, k, c.seed, this.col(c.owner));
    }
    for (const tr of this.tears) {
      ag.fillStyle(black, 1);
      ag.fillCircle(tr.x, tr.y, 4);
      ag.fillStyle(this.ink(MR.gooLit), 0.8);
      ag.fillCircle(tr.x - 1, tr.y - 1, 1.4);
    }

    // The ghoul and the Mirror's own readouts.
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!this.alive(f) || !this.mirrorSide(owner)) continue;
      const transit = !!s.swap;
      if (s.hidden && !transit && (owner === 'player' || s.emerged)) {
        drawGhoul(ag, f.x, f.y, this.aimAngle(owner), t, owner === 'player' && !s.emerged ? 0.85 : 1, this.ink(MR.shadow), this.ink(MR.white), s.emerged);
      }
      if (s.soul) {
        // A shadow of their element: smoke curling off the body, red eyes in it.
        for (let i = 0; i < 6; i++) {
          const a = t * 2 + i * (TAU / 6);
          ag.fillStyle(black, 0.45);
          ag.fillCircle(f.x + Math.cos(a) * 18, f.y + Math.sin(a) * 14 - ((t * 30 + i * 10) % 20), 9);
        }
        ag.fillStyle(this.ink(MR.red), 0.9);
        ag.fillCircle(f.x - 6, f.y - 6, 2);
        ag.fillCircle(f.x + 6, f.y - 6, 2);
      }
      if (!s.hidden || owner === 'player') {
        const y = f.y - this.bodyR(f) - 30;
        // Lives left: glass diamonds. Soul doses: dark orbs.
        for (let i = 0; i < MAX_REVIVES; i++) {
          const x = f.x - 14 + i * 14;
          ag.fillStyle(this.ink(i < MAX_REVIVES - s.lives ? MR.glassLit : MR.crack), 0.9);
          ag.fillTriangle(x, y - 5, x + 4, y, x, y + 5);
          ag.fillTriangle(x, y - 5, x - 4, y, x, y + 5);
        }
        for (let i = 0; i < s.doses; i++) {
          ag.fillStyle(this.ink(0x3a0a14), 0.95);
          ag.fillCircle(f.x - 8 + i * 8, y - 10, 3);
        }
      }
      if (owner === 'player' && s.ghost) {
        // The reform countdown over the ghoul.
        const k = Math.min(1, (now - s.ghost.start) / GHOST_MS);
        ag.lineStyle(3, this.ink(MR.glassLit), 0.8);
        ag.beginPath();
        ag.arc(f.x, f.y, 30, -Math.PI / 2, -Math.PI / 2 + TAU * k);
        ag.strokePath();
      }
    }

    // Effects.
    for (const e of this.fx) {
      const k = Math.min(1, (now - e.born) / e.ms);
      const col = this.col(e.owner);
      if (e.kind === 'claw') drawClaws(ag, e.x, e.y, e.ang, e.r, k, 1, black, this.ink(0x8a1a22));
      else if (e.kind === 'burst' || e.kind === 'reform') {
        const n = 10;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + e.seed;
          const d = e.kind === 'burst' ? e.r * k : e.r * (1 - k);
          drawGlassShard(ag, e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, a + k * 4, 9, 1 - k * 0.6, col);
        }
      } else if (e.kind === 'crack') {
        const a = k < 0.8 ? 1 : (1 - k) / 0.2;
        for (let i = 0; i < 8; i++) drawCrackLine(gg, e.x, e.y, (i / 8) * TAU + e.seed, e.r * 0.9, e.seed + i, this.ink(MR.crack), a * 0.9, 2.5);
        gg.fillStyle(black, 0.6 * a);
        gg.fillCircle(e.x, e.y, 16);
      } else {
        ag.lineStyle(3 * (1 - k) + 0.5, col(MR.glassLit), 0.8 * (1 - k));
        ag.strokeCircle(e.x, e.y, e.r * (0.4 + 0.6 * k));
      }
    }

    // The great mirror's frame (the glass itself is the mirror camera; without WebGL it is just dark).
    if (this.anyMirror()) {
      const r = this.mirrorRect();
      const shatter = BOTH.some((o) => this.side(o).fortunes) ? 1 : 0;
      drawMirrorFrame(frame, r.x, r.y, r.w, r.h, t, shatter, (c) => this.ink(c));
      if (!this.mirrorCam) {
        frame.fillStyle(this.ink(0x2a3038), 1);
        frame.fillRect(r.x, r.y, r.w, r.h);
      }
    }

    this.drawRealms(dg, ag);
    this.drawScreenFx(sc);
  }

  /** The mirror realm: pitch dark round the victim except a flashlight, the critters, the exit. */
  private drawRealms(dg: Phaser.GameObjects.Graphics, ag: Phaser.GameObjects.Graphics): void {
    const b = this.api.bounds;
    const t = this.t;
    for (const r of this.realms.values()) {
      const v = r.victim;
      if (!this.alive(v)) continue;
      const local = v === this.api.player;
      if (local) {
        const ang = this.lookAngle(v);
        const pts: Phaser.Geom.Point[] = [];
        const L = b.left - 60, T = b.top - 60, R = b.right + 60, B = b.bottom + 60;
        pts.push(new Phaser.Geom.Point(L, T), new Phaser.Geom.Point(R, T), new Phaser.Geom.Point(R, B), new Phaser.Geom.Point(L, B), new Phaser.Geom.Point(L, T));
        // Bridge into the lit shape (a cone plus a small circle round the body), walked the other way.
        const shape: Phaser.Geom.Point[] = [];
        const n = 18;
        for (let i = 0; i <= n; i++) {
          const a = ang - LIGHT_HALF + (i / n) * LIGHT_HALF * 2;
          shape.push(new Phaser.Geom.Point(v.x + Math.cos(a) * LIGHT_RANGE, v.y + Math.sin(a) * LIGHT_RANGE));
        }
        for (let i = 0; i <= 16; i++) {
          const a = ang + LIGHT_HALF + (i / 16) * (TAU - LIGHT_HALF * 2);
          shape.push(new Phaser.Geom.Point(v.x + Math.cos(a) * 40, v.y + Math.sin(a) * 40));
        }
        shape.reverse();
        pts.push(...shape, shape[0], new Phaser.Geom.Point(L, T));
        dg.fillStyle(0x000000, 0.97);
        dg.fillPoints(pts, true);
        // Soft edge of the beam.
        for (const side of [-1, 1]) {
          const a0 = ang + side * LIGHT_HALF;
          dg.fillStyle(0x000000, 0.45);
          dg.slice(v.x, v.y, LIGHT_RANGE, side > 0 ? a0 - 0.08 : a0, side > 0 ? a0 : a0 + 0.08, false);
          dg.fillPath();
        }
        dg.fillStyle(0xfff6d0, 0.05);
        dg.slice(v.x, v.y, LIGHT_RANGE, ang - LIGHT_HALF, ang + LIGHT_HALF, false);
        dg.fillPath();
      } else {
        dg.fillStyle(0x000000, 0.55);
        dg.fillCircle(v.x, v.y, 70);
      }
      const layer = local ? dg : ag;
      // The exit: a tall mirror, faintly glimmering in the dark.
      const pulse = 0.55 + 0.35 * Math.sin(t * 3);
      layer.fillStyle(0x4a5462, 1);
      layer.fillRoundedRect(r.exitX - 18, r.exitY - 30, 36, 60, 6);
      layer.fillStyle(0x9fb4c8, pulse);
      layer.fillRoundedRect(r.exitX - 13, r.exitY - 25, 26, 50, 4);
      layer.fillStyle(0xffffff, pulse * 0.6);
      layer.fillTriangle(r.exitX - 10, r.exitY - 22, r.exitX - 2, r.exitY - 22, r.exitX - 10, r.exitY);
      // Critters: black bodies vanish into the dark; the teeth shine.
      for (const c of r.critters) {
        if (this.now < c.goneUntil) continue;
        drawCreature(layer, 'grinner', c.x, c.y, Math.atan2(v.y - c.y, v.x - c.x), t, 1, c.seed, (x) => x);
      }
    }
    // Claws are visible to whoever is in the dark.
    if (this.realms.size && [...this.realms.values()].some((r) => r.victim === this.api.player)) {
      for (const e of this.fx) {
        if (e.kind !== 'claw') continue;
        drawClaws(dg, e.x, e.y, e.ang, e.r, Math.min(1, (this.now - e.born) / e.ms), 1, 0x2a2236, 0xff4040);
      }
    }
  }

  /** Jumpscare, the realm fade, and the MASH SPACE prompt — screen space. */
  private drawScreenFx(sc: Phaser.GameObjects.Graphics): void {
    const W = this.api.width, H = this.api.height;
    const now = this.now;
    const sk = (now - this.scareAt) / 750;
    if (sk >= 0 && sk < 1) {
      if (sk < 0.08) { sc.fillStyle(0xffffff, 1); sc.fillRect(0, 0, W, H); }
      else {
        sc.fillStyle(0x000000, 0.92 * (1 - Math.max(0, sk - 0.75) / 0.25));
        sc.fillRect(0, 0, W, H);
        sc.fillStyle(0x5a0000, 0.35);
        sc.fillRect(0, 0, W, H);
        if (sk < 0.85) drawScareFace(sc, W / 2, H / 2, H * 0.55, sk, this.t);
      }
    }
    const fk = (now - this.realmFadeAt) / 500;
    if (fk >= 0 && fk < 1) { sc.fillStyle(0x000000, 1 - fk); sc.fillRect(0, 0, W, H); }
    const g = this.grabs.get(this.api.player);
    if (g && g.sim) {
      if (!this.mashText) {
        this.mashText = this.api.scene.add.text(W / 2, H * 0.72, 'MASH SPACE!', {
          fontFamily: 'Arial Black, Arial', fontSize: '28px', color: '#ffffff', stroke: '#000000', strokeThickness: 6,
        }).setOrigin(0.5).setScrollFactor(0).setDepth(5001);
      }
      this.mashText.setVisible(true).setScale(1 + Math.sin(this.t * 20) * 0.05);
      const k = g.have / GRAB_PRESSES;
      sc.fillStyle(0x000000, 0.7);
      sc.fillRect(W / 2 - 102, H * 0.72 + 24, 204, 14);
      sc.fillStyle(0xe8eef4, 1);
      sc.fillRect(W / 2 - 100, H * 0.72 + 26, 200 * k, 10);
      sc.fillStyle(0x8a1a22, 1);
      sc.fillRect(W / 2 - 100 + 200 * (1 - (g.until - now) / GRAB_MS), H * 0.72 + 26, 2, 10);
    } else if (this.mashText) {
      this.mashText.setVisible(false);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isMirror('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const s = this.side('player');
    if (s.swap) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    if (pointer.leftButtonDown() && this.clickReady('player')) p.castAbility(MIRROR_ID.click, ctx());
    if (just(eKey)) {
      if (this.eReady('player')) p.castAbility(MIRROR_ID.e, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
    // R: tap launches the leech; with a dose banked, holding injects it instead.
    const rDown = rKey.isDown;
    if (rDown && !s.rWasDown) {
      // Consume the press, so a stolen element's kit cannot read it as its own R after an inject.
      Phaser.Input.Keyboard.JustDown(rKey);
      s.rDownAt = this.now;
      s.rInjected = false;
      if (this.isGhoul('player') || s.doses === 0) {
        if (this.rReady('player')) p.castAbility(MIRROR_ID.r, ctx());
        else Sfx.play('ui-denied', { volume: 0.3 });
        s.rInjected = true;
      }
    } else if (!rDown && s.rWasDown && !s.rInjected) {
      if (this.rReady('player')) p.castAbility(MIRROR_ID.r, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
    s.rWasDown = rDown;
    if (just(fKey)) {
      if (this.fReady('player')) p.castAbility(MIRROR_ID.f, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
    if (just(qKey) && !s.fortunes) p.castAbility(MIRROR_ID.q, ctx());
  }

  /** The hold half of R runs every frame (handleInput stops the moment the soul is worn). */
  private handleHeldR(): void {
    const s = this.side('player');
    if (!this.isMirror('player') || !s.rWasDown || s.rInjected) return;
    if (this.now - s.rDownAt >= INJECT_HOLD && this.canInject('player')) {
      s.rInjected = true;
      s.rWasDown = false;
      this.inject('player');
    }
  }

  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  private speedMult(who: Owner): number {
    const f = this.fighter(who);
    if (!this.alive(f)) return 1;
    let m = f.mirrorSlowMult;
    if (this.mirrorSide(who) && this.side(who).hidden) m *= GHOST_SPEED;
    return m;
  }

  playerVelocity(speed: number): { vx: number; vy: number } | null {
    const p = this.api.player;
    if (!this.alive(p)) return null;
    const g = this.grabs.get(p);
    if (g && g.sim) {
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      return d > 8 ? { vx: ((g.x - p.x) / d) * GRAB_PULL, vy: ((g.y - p.y) / d) * GRAB_PULL } : { vx: 0, vy: 0 };
    }
    const fl = this.flees.get(p);
    if (fl) {
      const d = Math.max(1, Math.hypot(p.x - fl.fx, p.y - fl.fy));
      return { vx: ((p.x - fl.fx) / d) * speed * 1.15, vy: ((p.y - fl.fy) / d) * speed * 1.15 };
    }
    if (this.isMirror('player') && this.side('player').swap) return { vx: 0, vy: 0 };
    return null;
  }

  isPlayerControlLost(): boolean {
    const p = this.api.player;
    return !!p && (this.flees.has(p) || !!this.grabs.get(p)?.sim);
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n || !this.owns(n)) return false;
    if (this.flees.has(n) || !!this.grabs.get(n)?.sim) return true;
    return this.isMirror('npc') && !!this.side('npc').swap;
  }

  /** The bot cannot see a hidden ghoul (unless it crawled out through the mirror). */
  npcBlinded(): boolean {
    if (this.mirrorSide('npc')) return false;
    const s = this.side('player');
    return this.mirrorSide('player') && s.hidden && !s.emerged;
  }

  /** A bot in the mirror realm makes for the exit, above everything. */
  npcObjective(): KitObjective | null {
    const n = this.api.npc;
    if (!n) return null;
    const r = this.realms.get(n);
    return r && r.sim ? { x: r.exitX, y: r.exitY } : null;
  }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    for (const c of this.creatures) {
      if (c.owner === attacker) continue;
      if (Math.hypot(c.x - x, c.y - y) <= radius + 10) c.hp -= damage;
    }
  }

  /** A summon purge: monstrosities and corrupted reflections inside the circle dissolve. */
  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    this.creatures = this.creatures.filter((c) => {
      if (c.owner === exceptOwner || Math.hypot(c.x - x, c.y - y) > radius) return true;
      report?.(c.x, c.y);
      n++;
      return false;
    });
    this.copies = this.copies.filter((c) => {
      if (c.owner === exceptOwner || !c.img || Math.hypot(c.img.x - x, c.img.y - y) > radius) return true;
      report?.(c.img.x, c.img.y);
      c.img.destroy();
      n++;
      return false;
    });
    return n;
  }

  getBarRatio(abilityId: string, time: number): number | null {
    if (!this.isMirror('player')) return null;
    const s = this.side('player');
    const ghoul = this.isGhoul('player');
    const r = (key: string, ms: number): number => Phaser.Math.Clamp(1 - ((s.readyAt[key] ?? 0) - time) / ms, 0, 1);
    switch (abilityId) {
      case MIRROR_ID.click: return s.fortunes ? r('cmd', COMMAND_CD) : ghoul ? r('claw', CLAW_CD) : r('flare', FLARE_CD);
      case MIRROR_ID.e: return ghoul ? r('scr', SCREECH_CD) : r('slam', SLAM_CD);
      case MIRROR_ID.r: return ghoul ? r('cpy', COPIES_CD) : r('leech', LEECH_CD);
      case MIRROR_ID.f: return ghoul ? r('storm', STORM_CD) : r('swap', SWAP_CD);
      case MIRROR_ID.q: return s.fortunes ? Math.max(0, s.fortunes.until - time) / FORTUNE_MS : null;
    }
    return null;
  }

  /** Online pseudo-casts, all `mrx-`. They describe the sender's Mirror (our npc) or our own body. */
  replayNet(id: string): boolean {
    if (!id.startsWith('mrx-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const me = this.api.player;
    const s = this.side('npc');
    switch (head) {
      case 'mrx-gh':
        s.lives = Math.min(MAX_REVIVES, s.lives + 1);
        s.ghost = { start: this.now, until: this.now + GHOST_MS };
        s.emerged = false;
        this.scatterShards('npc', this.mx(n(0)), n(1));
        this.addFx('burst', 'npc', this.mx(n(0)), n(1), { r: 60, ms: 500 });
        this.sfx('npc', 'crystal-shatter', this.mx(n(0)), 0.8, 0.9);
        break;
      case 'mrx-rv':
        s.ghost = null;
        s.emerged = false;
        s.shards = [];
        this.addFx('reform', 'npc', this.mx(n(0)), n(1), { r: 50, ms: 450 });
        break;
      case 'mrx-grab':
        if (this.alive(me) && !this.grabs.has(me) && !this.realms.has(me)) {
          this.grabs.set(me, { owner: 'npc', victim: me, x: this.mx(n(0)), y: n(1), start: this.now, until: this.now + GRAB_MS, have: 0, nextBot: 0, sim: true });
        }
        break;
      case 'mrx-esc':
        this.grabs.delete(this.api.npc);
        break;
      case 'mrx-rlm': {
        const v = this.api.npc;
        if (rest[0] === '1') {
          this.grabs.delete(v);
          this.realms.set(v, { owner: 'player', victim: v, exitX: v.x, exitY: v.y, start: this.now, until: this.now + REALM_MS, critters: [], sim: false, x: v.x, y: v.y });
        } else {
          this.realms.delete(v);
          if (!this.side('player').ghost) this.side('player').shards = [];
        }
        break;
      }
      case 'mrx-scr':
        if (this.alive(me)) { this.applyFlee('npc', me, this.mx(n(0)), n(1)); }
        break;
      case 'mrx-cpy':
        if (this.alive(me)) this.spawnCopies('npc', me);
        break;
      case 'mrx-sd':
        if (me) this.soulDrain.set(me, Phaser.Math.Clamp(Math.round(n(0)), 0, 3));
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every geometry check kit-side:
  //   Shatter Slam → realm → ghoul hunt: the bot slams up close; while its victim is in the realm
  //     it is a ghoul, so it chases them and claws / screeches / summons reflections.
  //   Screech → Beyond Flare: a fleeing target gets a shadow pool laid ahead of its retreat
  //     (`npcFlareAim`).
  //   Soul Leech → pick-up → inject: the bot walks to its crawling leech (`npcLeechPickup`), then
  //     injects a dose when its own E and F are spent and the target is in reach.
  //   Shard Storm through the target: a dead bot moves so the target sits between its shards and
  //     itself, then pulls (`npcStormSpot`) — that also moves where it will reform, away from them.
  //   Bad Fortunes as a ghoul: with time left before it reforms, it emerges to keep fighting.
  //   Mirrored Positioning: to escape when hurt and the mirror point is farther from the target.

  /** Where to stand so the shards fly through the target on their way. Side-effect free. */
  npcStormSpot(target: Fighter): Pt | null {
    const s = this.side('npc');
    if (!s.shards.length) return null;
    const dx = target.x - s.shardX, dy = target.y - s.shardY;
    const d = Math.hypot(dx, dy);
    if (d < 1) return null;
    return this.clamp(target.x + (dx / d) * 90, target.y + (dy / d) * 90);
  }

  /** Lead a fleeing target with the pool. Side-effect free. */
  npcFlareAim(target: Fighter): Pt | null {
    const fl = this.flees.get(target);
    if (!fl) return null;
    const d = Math.max(1, Math.hypot(target.x - fl.fx, target.y - fl.fy));
    return this.clamp(target.x + ((target.x - fl.fx) / d) * 150, target.y + ((target.y - fl.fy) / d) * 150);
  }

  /** The bot's own crawling leech with a dose in it. Side-effect free. */
  npcLeechPickup(): Pt | null {
    const l = this.leeches.find((x) => x.owner === 'npc' && x.state === 'crawl' && x.fat >= 0.5);
    return l ? { x: l.x, y: l.y } : null;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    if (s.swap) return null;
    const ghoul = this.isGhoul('npc');
    const victimRealm = this.realms.get(tgt);

    if (ghoul) {
      if (!b.skipSpecials) {
        if (s.ghost && !s.emerged && s.ghost.until - this.now > 6000 && b.self.getCooldownRatio(MIRROR_ID.q) >= 1) {
          const c = cast(MIRROR_ID.q);
          if (c) return c;
        }
        if (s.ghost && this.fReady('npc')) {
          const spot = this.npcStormSpot(tgt);
          if (spot) {
            if (Math.hypot(b.self.x - spot.x, b.self.y - spot.y) < 30) { const c = cast(MIRROR_ID.f); if (c) return c; }
            else { b.moveToward(spot.x, spot.y, 20); return null; }
          }
        }
        if (b.dist < SCREECH_R * 0.8 && this.eReady('npc')) { const c = cast(MIRROR_ID.e); if (c) return c; }
        if (!victimRealm && this.rReady('npc')) { const c = cast(MIRROR_ID.r, tgt.x, tgt.y); if (c) return c; }
      }
      b.moveToward(tgt.x, tgt.y, 50);
      if (b.dist < CLAW_RANGE && this.clickReady('npc')) return cast(MIRROR_ID.click, tgt.x, tgt.y);
      return null;
    }

    if (!b.skipSpecials) {
      // Soul: inject when the rest of the kit is spent.
      if (this.canInject('npc') && b.dist < 320 && !this.eReady('npc') && !this.fReady('npc') && this.soulTarget('npc')) {
        this.inject('npc');
        return null;
      }
      if (b.self.getCooldownRatio(MIRROR_ID.q) >= 1 && b.dist < 420) { const c = cast(MIRROR_ID.q); if (c) return c; }
      if (b.dist < 140 && this.eReady('npc')) { const c = cast(MIRROR_ID.e); if (c) return c; }
      if (b.hpRatio < 0.45 && b.dist < 200 && this.fReady('npc')) {
        const p = this.mirrorPoint('npc');
        if (Math.hypot(p.x - tgt.x, p.y - tgt.y) > b.dist + 150) { const c = cast(MIRROR_ID.f); if (c) return c; }
      }
      if (b.dist < LEECH_RANGE * 0.85 && this.rReady('npc')) { const c = cast(MIRROR_ID.r, b.aimX, b.aimY); if (c) return c; }
    }

    if (s.fortunes && this.clickReady('npc')) return cast(MIRROR_ID.click, tgt.x, tgt.y);

    const pick = this.npcLeechPickup();
    if (pick) b.moveToward(pick.x, pick.y, 10);
    else if (this.eReady('npc') && b.dist > 120) b.moveToward(tgt.x, tgt.y, 100);
    else if (b.dist < 170) {
      const a = Math.atan2(b.self.y - tgt.y, b.self.x - tgt.x);
      b.moveToward(b.self.x + Math.cos(a) * 120, b.self.y + Math.sin(a) * 120, 10);
    } else if (b.dist > 300) b.moveToward(tgt.x, tgt.y, 260);
    else b.stop();

    if (this.clickReady('npc') && b.dist < FLARE_RANGE + 40) {
      const lead = this.npcFlareAim(tgt);
      return lead ? cast(MIRROR_ID.click, lead.x, lead.y) : cast(MIRROR_ID.click, b.aimX, b.aimY);
    }
    return null;
  }
}
