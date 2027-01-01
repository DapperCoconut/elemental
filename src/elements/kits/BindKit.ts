import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import type { DamageOpts } from '../../entities/Fighter';
import { BodySection } from '../../entities/BodySection';
import { TroopBody } from '../../entities/TroopBody';
import type { Projectile } from '../../combat/Projectile';
import { graftBoost, graftDamageMult, graftStacks, GRAFT_MAX_STACKS } from '../../combat/SummonGraft';
import type { CastContext } from '../Ability';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { Sfx } from '../../audio';
import {
  BND, BindAvatar, BindColorFn, BindFx, boundPlaque, chainDagger, chainRun, chainShard, lostSoul, revenant, shackle, soulCore,
} from './BindVisuals';
import {
  BondLook, RITE, drawBindIdol, drawBond, drawClaw, drawCorpse, drawCorpseSlam, drawFaithBar, drawFlogSwing, drawSoulBar,
} from './BindRiteVisuals';
import { BindGod } from './BindGod';
import { FONT_DISPLAY } from '../../ui/Theme';

const BOTH: Owner[] = ['player', 'npc'];
const TAU = Math.PI * 2;

export const BIND_ID = { daggers: 'bind-daggers', link: 'bind-link', claw: 'bind-claw', flog: 'bind-flog', final: 'bind-final', offer: 'bind-offer' };

// ── Bound (passive) ───────────────────────────────────────────────────────────
type CurseId = 'shackled' | 'brittle' | 'feeble' | 'sluggish';
const CURSES: Record<CurseId, { name: string; emoji: string; what: string; blessed: string; good: string }> = {
  shackled: { name: 'Shackled', emoji: '⛓️', what: 'slower movement', blessed: 'Loosed', good: 'faster movement' },
  brittle: { name: 'Brittle', emoji: '💔', what: 'more damage taken', blessed: 'Tempered', good: 'less damage taken' },
  feeble: { name: 'Feeble', emoji: '🥀', what: 'less damage dealt', blessed: 'Exalted', good: 'more damage dealt' },
  sluggish: { name: 'Sluggish', emoji: '⏳', what: 'longer cooldowns', blessed: 'Quickened', good: 'shorter cooldowns' },
};
const CURSE_IDS = Object.keys(CURSES) as CurseId[];
const CURSE_MAX = 0.25;

// ── Souls ─────────────────────────────────────────────────────────────────────
const SOUL_MAX = 5, SOUL_SPAWN_MS = 3000, SOUL_FIRST_MS = 700, SOUL_DRIFT = 34, SOUL_HP = 60;
const CORPSE_MS = 5000, CORPSE_MAX = 14;

// ── Chainbound Daggers (Click) ────────────────────────────────────────────────
const DAGGER_SPEED = 640, DAGGER_DAMAGE = 11, DAGGER_HIT_PAD = 5, DAGGER_STICK_MS = 5000, DAGGER_STUCK_MAX = 6;
const SPRAY_MS = 1500, SPRAY_COUNT = 3, SPRAY_RANGE = 540, SPRAY_DAMAGE = 4;
const FRAG_DAMAGE = 5, FRAG_SPEED = 820, FRAG_LIFE_MS = 420, DETONATE_FRAGS = 7, DETONATE_CONE = 0.34, DETONATE_GUARD_MS = 300;
/** Eternity Bind (Click+). */
const SLAM_PICK_R = 48, SLAM_REACH = 460, SLAM_OUT = 95, SLAM_R = 82, SLAM_DMG = 28, SLAM_MS = 280, SLAM_GAP_MS = 700;

// ── Soul Link (E) ─────────────────────────────────────────────────────────────
/** What is left of a shared hit, split evenly between you and every soul on you. */
const LINK_TAKEN = 0.7, LINK_TAKEN_HOT = 0.5;
const LINK_DRAIN = 5, LINK_HEAL = 4, LINK_HEAL_HOT = 1.7, LINK_LEASH = 115;
/** Linked Force (E+). */
const SHIELD_OUT = 66, SHIELD_HALF = 62, SHIELD_DRAIN = 2.5, SHIELD_MAX = 2, SHIELD_BITE = 0.6;

// ── Chain Claw (R) ────────────────────────────────────────────────────────────
const CLAW_MS = 8000, CLAW_MAX = 2, CLAW_ARM_MS = 220, CLAW_R = 30, TRAP_MS = 3000, TRAP_MS_HOT = 4500, TRAP_SLACK = 20, TRAP_DMG = 8, TRAP_REST_MS = 4000;
const GRIP_MS = 4000, REGRAB_MS = 550, FLY_SPEED = 1050, LAUNCH_SPEED = 1080, LAUNCH_MS = 420;
/** Whisp Heart (R+). */
const HEART_PULL_R = 125, HEART_SOULS = 3, HEART_DRAIN = 14, WHISP_DMG = 4, WHISP_TICK_MS = 400, WHISP_VULN = 1.25;
const WEAVE_MS = 6000, WEAVE_SPEED = 1.35, WEAVE_WHISPS = 6, WEAVE_R = 52;

// ── Positional Bind (F) ───────────────────────────────────────────────────────
const FLOG_REACH = 170, FLOG_HALF = 0.78, FLOG_DMG = 20, FLOG_MS = 4000, FLOG_SWING_MS = 300, FLOG_OWN_SPEED = 0.45;
/** However it is stretched (taut, overlapping), nobody is held longer than this. */
const FLOG_CAP_MS = 7000;
/** Further than this in one frame is a teleport, which drags nobody. */
const DRAG_MAX = 42;
/** Vile Flog (F+). */
const TAUT_LEN = 150, TAUT_MS = 3500, TAUT_OWN_SPEED = 0.12, TAUT_DAMP = 0.6, TAUT_MAX_V = 1000, WALL_DMG = 10, WALL_DMG_MAX = 26, WALL_V = 240, BALL_DMG = 14;
const VILE_SOUL_DMG = 22, VILE_HEAL = 6;

// ── Final Bind (Q) ────────────────────────────────────────────────────────────
const FINAL_MS = 6000, FINAL_REACH = 620, FINAL_HOT = 1.25;
/** Wrathful Revenant (Q+). */
const REV_MS = 10_000, REV_KEEP = 150, REV_SPEED = 210, REV_EVERY_MS = 1500, REV_WIND_MS = 380, REV_DASH = 860, REV_OVER = 95, REV_DMG = 18, REV_HIT_R = 30;
const REV_VOLLEY_MS = 950, REV_VOLLEY = 4, REV_SHOT_DMG = 4, REV_HURT_MS = 1200, REV_HURT_SPEED = 0.4;

// ── Mastery ───────────────────────────────────────────────────────────────────
const IDOL_MAX = 3, IDOL_EVERY_MS = 6500, IDOL_LIFE_MS = 26_000, IDOL_USE_R = 72, IDOL_LEASH = 135;
/** Overlapping binds run down this fast, and burn whoever walks through them. */
const HOT_CLOCK = 0.5, HOT_DMG = 7, HOT_TICK_MS = 400, HOT_R = 13;
const OFFER_CD_MS = 5000, OFFER_R = 210, OFFER_DMG = 10, OFFER_PER = 7, FAITH_PER = 0.1, FAITH_DRIFT = 0.06, FAITH_AFTER = 0.5;

// ── Focuses ───────────────────────────────────────────────────────────────────
const MAIDEN_STICK_MS = 9000, MAIDEN_STUCK_MAX = 9, MAIDEN_SPRAY = 5, MAIDEN_HEAL = 0.5;
const CHOKE_MS = 6000, CHOKE_TICK_MS = 500, CHOKE_TICK_DMG = 4, CHOKE_CURSE = 1.5, CHOKE_DAGGER = 8;
const HATE_FINAL_MS = 8000, HATE_FINAL_MULT = 1.25, HATE_LASH_DMG = 15, HATE_LASH_R = 320, HATE_SOUL_TAKEN = 2;

const NET_MS = 110;

// ── What is on the field ──────────────────────────────────────────────────────
interface Soul { id: number; x: number; y: number; heading: number; hp: number; seed: number; hurtAt: number; /** R+: the claw it is stuck on. */ claw: number; nx: number; ny: number }
interface Corpse { id: number; x: number; y: number; until: number; seed: number }
/** Every bind can hang from an idol (`idol`) instead of from you, and overlap another (`hot`). */
interface Link { soul: number; idol: number; hot: boolean }
interface Shield { a: number; b: number; hot: boolean }
interface Claw { id: number; x: number; y: number; born: number; left: number; whisp: boolean; hot: boolean; trap: { f: Fighter; left: number; tickAt: number } | null }
interface Flog { f: Fighter; left: number; /** How long it has held them. */ held: number; taut: boolean; idol: number; len: number; hot: boolean; px: number; py: number; vx: number; vy: number; tickAt: number; wallAt: number }
interface Final { f: Fighter; left: number; idol: number; hot: boolean }
interface Idol { id: number; x: number; y: number; born: number; until: number }
interface Rev {
  body: TroopBody | null; x: number; y: number; nx: number; ny: number; ang: number; left: number; state: 'stalk' | 'wind' | 'dash'; at: number;
  tx: number; ty: number; hit: Set<Fighter>; hurtUntil: number; volleyAt: number; volleys: number; seed: number;
}
interface Dagger { owner: Owner; x: number; y: number; ang: number; stuckUntil: number; nextSprayAt: number; seed: number }
interface Frag { owner: Owner; x: number; y: number; ang: number; damage: number; dieAt: number; red: boolean }
interface Slam { owner: Owner; x0: number; y0: number; x: number; y: number; start: number; seed: number }
interface Line { bind: { hot: boolean }; look: BondLook | 'claw'; a: { x: number; y: number }; b: { x: number; y: number }; idol: number; /** Who is on the end of it. */ on: Fighter | null }

interface Side {
  curse: CurseId | null; strength: number; faith: number; godWas: boolean;
  souls: Soul[]; corpses: Corpse[]; links: Link[]; shields: Shield[]; claws: Claw[]; idols: Idol[]; flogs: Flog[]; final: Final | null; rev: Rev | null;
  grip: { claw: Claw; since: number } | null; fly: { claw: Claw; until: number } | null; launch: { vx: number; vy: number; born: number } | null; regrabAt: number;
  weaveUntil: number; whisps: number;
  swing: { ang: number; at: number } | null;
  nextSoulAt: number; nextIdolAt: number; offerAt: number; slamAt: number; popAt: number; denyAt: number; healDebt: number;
  aimX: number; aimY: number; lastX: number; lastY: number; hotAt: Map<Fighter, number>; trapRest: Map<Fighter, number>;
}

const makeSide = (): Side => ({
  curse: null, strength: 1, faith: 0, godWas: false,
  souls: [], corpses: [], links: [], shields: [], claws: [], idols: [], flogs: [], final: null, rev: null,
  grip: null, fly: null, launch: null, regrabAt: 0, weaveUntil: 0, whisps: 0, swing: null,
  nextSoulAt: 0, nextIdolAt: 0, offerAt: 0, slamAt: 0, popAt: 0, denyAt: 0, healDebt: 0,
  aimX: 0, aimY: 0, lastX: NaN, lastY: NaN, hotAt: new Map(), trapRest: new Map(),
});

type Pick = { soul: Soul; claw?: undefined } | { claw: Claw; soul?: undefined };

export interface BindArenaApi extends KitArenaApi {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
  addEnemyBody(f: Fighter): void;
  removeEnemyBody(f: Fighter): void;
  addPlayerPart(f: Fighter): void;
  removePlayerPart(f: Fighter): void;
}

/**
 * Bind — something in chains, born under a curse, that ties everything to everything else.
 *
 * - **Bound**: one random curse, a quarter off something, all match. Nothing but faith (mastery) touches it.
 * - **Souls** wander the arena in plain sight, each with a bar. One that dies leaves a corpse for a few seconds.
 * - **Chainbound Daggers** (click) stick in walls; right click blows them all up. **Soul Link** (E) shares your hits with a
 *   soul and heals you as it fades. **Chain Claw** (R) is your grapple and their trap. **Positional Bind** (F) ties their
 *   steps to yours. **Final Bind** (Q) sends every hit you take to them.
 * - Upgrades: corpses as hammers, two souls as a shield (`shields`), souls dying on a claw (`whisp`, `weaveUntil`), the
 *   flog pulled taut (`Flog.taut`), a soul as a revenant (`rev`).
 * - Mastery: binds that overlap (`markOverlaps`) are stronger and burn, idols hold binds for you, and Offer turns corpses
 *   into faith, which turns the curse round and at last wakes the god (`BindGod.ts`).
 *
 * `linesOf` is the one list of every bind as a line: overlaps, burning and drawing all read it. Art: `BindRiteVisuals.ts`.
 *
 * Online each machine runs its own Bind; the other gets the whole picture several times a second (`bnd-w`, `wire` / `hear`)
 * and only draws it, except what is tied to its own player's body, which it moves itself. `bnd-rh` is a hit on the other
 * side's revenant. A co-op ally gets the same picture, unmirrored, and nothing of it touches anyone. Damage taken goes through `Fighter.bindHitFilter`, after armour and before shields.
 */
export class BindKit implements KitModule {
  readonly id = 'bind';
  private readonly pcol: BindColorFn;
  private readonly ncol: BindColorFn;
  private readonly pfx: BindFx;
  private readonly nfx: BindFx;
  private readonly avatars: Record<Owner, BindAvatar | null> = { player: null, npc: null };
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;
  private hudText: Record<Owner, Phaser.GameObjects.Text | null> = { player: null, npc: null };

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private daggers: Dagger[] = [];
  private frags: Frag[] = [];
  private slams: Slam[] = [];
  private readonly god: BindGod;
  /** Hits to pass on, dealt after the one being taken has finished. */
  private pending: Array<() => void> = [];
  private passing = false;
  private touched = new Set<Fighter>();
  private speeds = new Map<Fighter, number>();
  private seq = 1;
  private netAt = 0;
  private rmbWas = false;
  private lmbSpent = false;
  private t = 0;

  constructor(private readonly api: BindArenaApi) {
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
    this.pfx = new BindFx(api.scene, this.pcol);
    this.nfx = new BindFx(api.scene, this.ncol);
    const kit = this;
    this.god = new BindGod({
      get scene() { return api.scene; }, get now() { return kit.now; }, get bounds() { return api.bounds; },
      simulates: (o) => this.simulates(o), targetsOf: (o) => this.targetsOf(o), fighter: (o) => this.fighter(o), bodyR: (f) => this.bodyR(f),
      hurt: (o, t, dmg, x, y, dot) => this.hurt(o, t, dmg, x, y, dot), fx: (o) => this.fx(o),
    });
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private get duelOnline(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private other(owner: Owner): Owner { return owner === 'player' ? 'npc' : 'player'; }
  private fx(owner: Owner): BindFx { return owner === 'player' ? this.pfx : this.nfx; }
  private col(owner: Owner): BindColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private dist(a: { x: number; y: number }, b: { x: number; y: number }): number { return Math.hypot(a.x - b.x, a.y - b.y); }
  private isBind(owner: Owner): boolean { return (owner === 'player' ? this.api.elementId : this.api.npcElementId) === 'bind'; }
  /** Whether this machine decides what that side does; an online opponent is only drawn here. */
  private simulates(owner: Owner): boolean { return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion); }
  private up(owner: Owner, slot: string): boolean { return this.isBind(owner) && this.api.hasUpgrade(owner, slot); }
  private mastered(owner: Owner): boolean { return this.isBind(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn()); }
  private hasOffer(owner: Owner): boolean {
    return this.mastered(owner) && (owner === 'player' ? this.api.masteryBind('shift') : this.api.npcMasteryBind('shift')) === BIND_ID.offer;
  }
  private focus(owner: Owner, name: 'maiden' | 'choke' | 'hatred'): boolean { return this.isBind(owner) && this.api.hasFocus(owner, `bind-${name}`); }
  private stat(owner: Owner, key: string, n = 1): void { if (owner === 'player' && this.isBind('player')) this.api.addMasteryStat(key, n); }
  private relay(owner: Owner, id: string): void { if (owner === 'player' && this.api.isOnline) this.api.broadcast(id); }
  private sfx(name: string, x: number, rate = 1, volume = 0.6): void { Sfx.playAt(name, x, { rate, volume }); }
  private canAct(f: Fighter): boolean { const w = Date.now(); return w >= Math.max(f.disarmedUntil, f.stunnedUntil, f.chickenUntil, f.silencedUntil); }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    return (owner === 'player' ? this.api.enemies : this.api.player.bodies()).filter((f) => this.alive(f) && this.api.isTargetable(f));
  }
  /** Bodies a bind can hold: people, not their parts and not their soldiers. */
  private bindable(owner: Owner): Fighter[] {
    if (owner === 'npc') return this.api.isInvasion || !this.alive(this.api.player) ? [] : [this.api.player];
    return this.targetsOf(owner).filter((f) => !(f instanceof TroopBody) && !(f instanceof BodySection));
  }
  private nearest(owner: Owner, x: number, y: number, within = Infinity): Fighter | null {
    let best: Fighter | null = null, bd = within;
    for (const f of this.targetsOf(owner)) { const d = Math.hypot(f.x - x, f.y - y); if (d < bd) { bd = d; best = f; } }
    return best;
  }
  private clamp(x: number, y: number, pad = 24): { x: number; y: number } {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }
  private segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey, u = l2 > 0 ? Phaser.Math.Clamp(((px - ax) * ex + (py - ay) * ey) / l2, 0, 1) : 0;
    return Math.hypot(px - ax - ex * u, py - ay - ey * u);
  }
  /** Where two segments cross, well clear of either one's ends. */
  private crosses(p: Line, q: Line, margin = 0.03): boolean {
    const rx = p.b.x - p.a.x, ry = p.b.y - p.a.y, sx = q.b.x - q.a.x, sy = q.b.y - q.a.y, d = rx * sy - ry * sx;
    if (Math.abs(d) < 1e-6) return false;
    const qx = q.a.x - p.a.x, qy = q.a.y - p.a.y, u = (qx * sy - qy * sx) / d, v = (qx * ry - qy * rx) / d;
    return u > margin && u < 1 - margin && v > margin && v < 1 - margin;
  }

  /** Every Bind hit goes through here, and only on the machine that decides it. */
  private hurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number, dot = false): void {
    if (!this.simulates(owner) || !this.alive(t) || dmg <= 0) return;
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: this.fighter(owner), sourceX: x, sourceY: y, dot });
  }

  private deny(owner: Owner): void {
    const s = this.side(owner);
    if (owner !== 'player' || this.now - s.denyAt < 500) return;
    s.denyAt = this.now;
    this.sfx('ui-denied', this.api.player.x, 0.7, 0.7);
  }

  private moveBody(f: Fighter, x: number, y: number): void {
    const p = this.clamp(x, y, this.bodyR(f));
    f.x = p.x; f.y = p.y;
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    for (const o of BOTH) { this.endRev(o, true); this.avatars[o]?.destroy(); this.avatars[o] = null; this.hudText[o]?.destroy(); this.hudText[o] = null; }
    for (const f of this.touched) this.clearBody(f);
    for (const f of [this.api.player, this.api.npc]) if (f) { this.clearBody(f); f.bindHitFilter = null; }
    this.touched.clear(); this.speeds.clear();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.daggers = []; this.frags = []; this.slams = []; this.pending = []; this.passing = false;
    this.god.reset();
    this.netAt = 0; this.rmbWas = false; this.lmbSpent = false; this.t = 0;
    for (const k of ['groundGfx', 'airGfx', 'hudGfx'] as const) { this[k]?.destroy(); this[k] = null; }
    for (const id of ['curse', 'link', 'weave', 'final', 'rev', 'faith', 'flogged', 'trapped', 'marked']) this.api.setStatusIndicator(`bind-${id}`, null);
  }

  private clearBody(f: Fighter): void { f.bindIncomingMult = 1; f.bindOutgoingMult = 1; f.bindCooldownMult = 1; f.bindSlowMult = 1; }

  private ensure(): void {
    const { scene } = this.api;
    this.groundGfx ??= scene.add.graphics().setDepth(4);
    this.airGfx ??= scene.add.graphics().setDepth(16);
    this.hudGfx ??= scene.add.graphics().setScrollFactor(0).setDepth(29);
    for (const o of BOTH) if (this.isBind(o)) this.avatars[o] ??= new BindAvatar(scene, this.col(o));
  }

  // ── Input ──────────────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mx: number, my: number): void {
    const s = this.sides.player, p = this.api.player, K = Phaser.Input.Keyboard;
    s.aimX = mx; s.aimY = my;
    const right = pointer.rightButtonDown(), rightHit = right && !this.rmbWas;
    this.rmbWas = right;
    const left = pointer.leftButtonDown();
    if (!left) this.lmbSpent = false;
    const e = K.JustDown(this.api.eKey), r = K.JustDown(this.api.rKey), f = K.JustDown(this.api.fKey), q = K.JustDown(this.api.qKey), c = this.hasOffer('player') && K.JustDown(this.api.masteryKey);
    if (!this.alive(p)) return;
    if (rightHit && !this.trySlam('player', mx, my)) this.detonate('player');

    // Hanging off a claw, the click is the jump.
    if (s.grip) {
      if (left && !this.lmbSpent) { this.lmbSpent = true; this.launch('player', mx, my); }
      else if (this.api.spaceKey.isDown) this.letGo('player');
    }
    const ctx = (): CastContext => this.api.buildPlayerContext(mx, my);
    if (left && !this.lmbSpent && !s.grip) p.castAbility(BIND_ID.daggers, ctx());
    if (e && !this.tieToIdol('player') && p.getCooldownRatio(BIND_ID.link) >= 1) { if (this.pickLink('player', mx, my)) p.castAbility(BIND_ID.link, ctx()); else this.deny('player'); }
    if (r) p.castAbility(BIND_ID.claw, ctx());
    if (f && !this.pullTaut('player')) p.castAbility(BIND_ID.flog, ctx());
    if (q && p.getCooldownRatio(BIND_ID.final) >= 1) { if (this.pickFinal('player', mx, my)) p.castAbility(BIND_ID.final, ctx()); else this.deny('player'); }
    if (c && !this.offer('player')) this.deny('player');
  }

  // ── Click: Chainbound Daggers ──────────────────────────────────────────────

  doDaggers(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner), ang = Math.atan2(ty - f.y, tx - f.x);
    s.aimX = tx; s.aimY = ty;
    this.daggers.push({ owner, x: f.x + Math.cos(ang) * 18, y: f.y + Math.sin(ang) * 18, ang, stuckUntil: 0, nextSprayAt: 0, seed: Math.random() * 999 });
    this.avatars[owner]?.play('punch', ang, 160);
  }

  private frag(owner: Owner, x: number, y: number, ang: number, damage: number, life = FRAG_LIFE_MS, red = false): void {
    this.frags.push({ owner, x, y, ang, damage, dieAt: this.now + life, red });
  }

  /** Right click: every dagger of yours, in the air or in a wall, becomes a shotgun of chain. */
  private detonate(owner: Owner): void {
    const s = this.side(owner), mine = this.daggers.filter((d) => d.owner === owner);
    if (!mine.length || this.now - s.popAt < DETONATE_GUARD_MS) return;
    s.popAt = this.now;
    this.relay(owner, 'bnd-pop');
    for (const d of mine) {
      const t = d.stuckUntil ? this.nearest(owner, d.x, d.y, SPRAY_RANGE) : null, ang = t ? Math.atan2(t.y - d.y, t.x - d.x) : d.stuckUntil ? d.ang + Math.PI : d.ang;
      for (let i = 0; i < DETONATE_FRAGS; i++) this.frag(owner, d.x, d.y, ang + (i / (DETONATE_FRAGS - 1) - 0.5) * 2 * DETONATE_CONE + (Math.random() - 0.5) * 0.08, FRAG_DAMAGE, FRAG_LIFE_MS * (0.85 + Math.random() * 0.3));
      this.fx(owner).daggerBurst(d.x, d.y, ang);
    }
    this.daggers = this.daggers.filter((d) => d.owner !== owner);
    const x = this.fighter(owner).x;
    this.sfx('crystal-shatter', x, 1.3); this.sfx('chain', x, 0.8);
  }

  private updateDaggers(dt: number): void {
    const b = this.api.bounds, now = this.now;
    this.daggers = this.daggers.filter((d) => {
      const maiden = this.focus(d.owner, 'maiden');
      if (d.stuckUntil) {
        if (now >= d.stuckUntil) return false;
        if (now >= d.nextSprayAt) {
          d.nextSprayAt = now + SPRAY_MS;
          const t = this.nearest(d.owner, d.x, d.y, SPRAY_RANGE), n = maiden ? MAIDEN_SPRAY : SPRAY_COUNT;
          if (t) {
            const ang = Math.atan2(t.y - d.y, t.x - d.x);
            for (let k = 0; k < n; k++) this.frag(d.owner, d.x, d.y, ang + (k - (n - 1) / 2) * 0.13 + (Math.random() - 0.5) * 0.06, SPRAY_DAMAGE, FRAG_LIFE_MS * 1.4);
            this.fx(d.owner).daggerBurst(d.x, d.y, ang);
          }
        }
        return true;
      }
      const x0 = d.x, y0 = d.y;
      d.x += Math.cos(d.ang) * DAGGER_SPEED * dt; d.y += Math.sin(d.ang) * DAGGER_SPEED * dt;
      const dmg = this.focus(d.owner, 'choke') ? CHOKE_DAGGER : DAGGER_DAMAGE;
      if (this.stopsShot(this.other(d.owner), x0, y0, d.x, d.y, 4, dmg)) return false;
      for (const t of this.targetsOf(d.owner)) {
        if (this.segDist(t.x, t.y, x0, y0, d.x, d.y) > this.bodyR(t) + DAGGER_HIT_PAD) continue;
        this.hurt(d.owner, t, dmg, x0, y0);
        this.fx(d.owner).daggerHit(t.x, t.y, d.ang, false);
        return false;
      }
      if (d.x <= b.left + 4 || d.x >= b.right - 4 || d.y <= b.top + 4 || d.y >= b.bottom - 4) {
        Object.assign(d, this.clamp(d.x, d.y, 4));
        d.stuckUntil = now + (maiden ? MAIDEN_STICK_MS : DAGGER_STICK_MS);
        d.nextSprayAt = now + SPRAY_MS * 0.6;
        this.sfx('shield-block', d.x, 1.5, 0.35);
      }
      return true;
    });
    for (const o of BOTH) {
      const stuck = this.daggers.filter((d) => d.owner === o && d.stuckUntil).sort((x, y) => x.stuckUntil - y.stuckUntil);
      const drop = stuck.slice(0, Math.max(0, stuck.length - (this.focus(o, 'maiden') ? MAIDEN_STUCK_MAX : DAGGER_STUCK_MAX)));
      if (drop.length) this.daggers = this.daggers.filter((d) => !drop.includes(d));
    }
    this.frags = this.frags.filter((fr) => {
      if (now >= fr.dieAt) return false;
      const x0 = fr.x, y0 = fr.y;
      fr.x += Math.cos(fr.ang) * FRAG_SPEED * dt; fr.y += Math.sin(fr.ang) * FRAG_SPEED * dt;
      if (fr.x < b.left || fr.x > b.right || fr.y < b.top || fr.y > b.bottom || this.stopsShot(this.other(fr.owner), x0, y0, fr.x, fr.y, 3, fr.damage)) return false;
      const t = this.targetsOf(fr.owner).find((k) => this.segDist(k.x, k.y, x0, y0, fr.x, fr.y) <= this.bodyR(k) + 3);
      if (t) this.hurt(fr.owner, t, fr.damage, x0, y0);
      return !t;
    });
  }

  // ── Click+: Eternity Bind ──────────────────────────────────────────────────

  private corpseAt(owner: Owner, x: number, y: number): Corpse | null {
    const f = this.fighter(owner);
    let best: Corpse | null = null, bd = SLAM_PICK_R;
    for (const c of this.side(owner).corpses) { const d = Math.hypot(c.x - x, c.y - y); if (d < bd && this.dist(c, f) <= SLAM_REACH) { bd = d; best = c; } }
    return best;
  }

  /** Right click on a corpse: over the shoulder and down in front of you. `aim` is where "in front" is, if not the cursor. */
  private trySlam(owner: Owner, x: number, y: number, aim?: { x: number; y: number }): boolean {
    const s = this.side(owner), f = this.fighter(owner), c = this.up(owner, 'click') ? this.corpseAt(owner, x, y) : null;
    if (!c || !this.canAct(f)) return false;
    if (this.now < s.slamAt) return true;
    s.slamAt = this.now + SLAM_GAP_MS;
    s.corpses = s.corpses.filter((k) => k !== c);
    const ang = Math.atan2((aim?.y ?? y) - f.y, (aim?.x ?? x) - f.x), to = this.clamp(f.x + Math.cos(ang) * SLAM_OUT, f.y + Math.sin(ang) * SLAM_OUT, 10);
    this.throwSlam(owner, c.x, c.y, to.x, to.y);
    this.relay(owner, `bnd-sl:${Math.round(c.x)}:${Math.round(c.y)}:${Math.round(to.x)}:${Math.round(to.y)}`);
    return true;
  }

  private throwSlam(owner: Owner, x0: number, y0: number, x: number, y: number): void {
    this.slams.push({ owner, x0, y0, x, y, start: this.now, seed: Math.random() * 99 });
    this.avatars[owner]?.play('slam', Math.atan2(y - this.fighter(owner).y, x - this.fighter(owner).x), SLAM_MS);
    this.sfx('chain', x0, 1.2, 0.8);
  }

  private updateSlams(): void {
    this.slams = this.slams.filter((m) => {
      if (this.now < m.start + SLAM_MS) return true;
      const r = splashOf(this.fighter(m.owner), SLAM_R);
      this.fx(m.owner).ritualDrive(m.x, m.y, r);
      this.fx(m.owner).soulPop(m.x, m.y, BND.soul);
      this.api.scene.cameras.main.shake(140, 0.006);
      this.sfx('quake', m.x, 1.1, 0.7);
      for (const t of this.targetsOf(m.owner)) if (this.dist(t, m) <= r + this.bodyR(t) * 0.5) this.hurt(m.owner, t, SLAM_DMG, m.x, m.y);
      if (this.simulates(m.owner)) this.api.notifyAoe(m.x, m.y, r, m.owner, SLAM_DMG);
      return false;
    });
  }

  // ── Souls ──────────────────────────────────────────────────────────────────

  private soul(owner: Owner, id: number): Soul | undefined { return this.side(owner).souls.find((x) => x.id === id); }
  private isTied(owner: Owner, id: number): boolean {
    const s = this.side(owner);
    return s.links.some((l) => l.soul === id) || s.shields.some((h) => h.a === id || h.b === id);
  }

  private hurtSoul(so: Soul | undefined, n: number): void {
    if (!so) return;
    so.hp -= n;
    so.hurtAt = this.now;
  }

  private spawnSoul(owner: Owner): void {
    const b = this.api.bounds, x = Phaser.Math.Between(b.left + 60, b.right - 60), y = Phaser.Math.Between(b.top + 90, b.bottom - 60);
    this.side(owner).souls.push({ id: this.seq++, x, y, nx: x, ny: y, heading: Math.random() * TAU, hp: SOUL_HP, seed: Math.random() * 999, hurtAt: -1e9, claw: 0 });
  }

  /** It is over for this one. What is left of it lies there. */
  private killSoul(owner: Owner, so: Soul): void {
    const s = this.side(owner), linked = s.links.some((l) => l.soul === so.id);
    s.souls = s.souls.filter((k) => k !== so);
    s.corpses.push({ id: so.id, x: so.x, y: so.y, seed: so.seed, until: this.mastered(owner) ? Infinity : this.now + CORPSE_MS });
    if (s.corpses.length > CORPSE_MAX) s.corpses.shift();
    this.fx(owner).soulPop(so.x, so.y, BND.soul);
    this.sfx('ghost-wail', so.x, 1.6, 0.4);
    if (linked && this.focus(owner, 'hatred')) {
      const t = this.nearest(owner, so.x, so.y, HATE_LASH_R);
      if (t) { this.fx(owner).revenantStreak(so.x, so.y, t.x, t.y); this.hurt(owner, t, HATE_LASH_DMG, so.x, so.y); }
    }
    const claw = s.claws.find((c) => c.id === so.claw);
    if (!claw) return;
    claw.whisp = true;
    if (s.grip?.claw === claw) this.weave(owner, claw);
  }

  private updateSouls(owner: Owner, dt: number): void {
    const s = this.side(owner), f = this.fighter(owner), now = this.now, b = this.api.bounds;
    s.corpses = s.corpses.filter((c) => now < c.until);
    if (!this.simulates(owner)) {
      const k = Math.min(1, dt * 9);
      for (const so of s.souls) { so.x += (so.nx - so.x) * k; so.y += (so.ny - so.y) * k; }
      return;
    }
    if (this.isBind(owner) && this.alive(f) && s.souls.length < SOUL_MAX && now >= s.nextSoulAt) {
      this.spawnSoul(owner);
      s.nextSoulAt = now + (s.souls.length < 3 && this.t < 6 ? SOUL_FIRST_MS : SOUL_SPAWN_MS);
    }
    const weaving = now < s.weaveUntil, crowd = s.souls.filter((so) => !so.claw && !this.isTied(owner, so.id));
    for (const so of s.souls) {
      const x0 = so.x, y0 = so.y, link = s.links.find((l) => l.soul === so.id), shield = s.shields.findIndex((h) => h.a === so.id || h.b === so.id), claw = s.claws.find((c) => c.id === so.claw);
      if (shield >= 0) {
        const p = this.shieldSpot(owner, shield, s.shields[shield].a === so.id ? -1 : 1), k = Math.min(1, dt * 7);
        so.x += (p.x - so.x) * k; so.y += (p.y - so.y) * k; so.claw = 0;
        this.hurtSlow(so, SHIELD_DRAIN * dt * (s.shields[shield].hot ? HOT_CLOCK : 1));
      } else if (link) {
        const a = this.anchor(owner, link.idol), d = this.dist(a, so);
        so.claw = 0;
        if (d > LINK_LEASH) { const v = Math.min(d - LINK_LEASH, (60 + (d - LINK_LEASH) * 3) * dt); so.x += (a.x - so.x) / d * v; so.y += (a.y - so.y) / d * v; } else this.drift(so, dt, 0.7);
        this.hurtSlow(so, LINK_DRAIN * dt * (link.hot ? HOT_CLOCK : 1));
      } else if (claw) {
        const i = s.souls.filter((k) => k.claw === claw.id).indexOf(so), p = this.t * 1.4 + i * TAU / HEART_SOULS;
        so.x += (claw.x + Math.cos(p) * 20 - so.x) * Math.min(1, dt * 6); so.y += (claw.y + Math.sin(p) * 12 - so.y) * Math.min(1, dt * 6);
        this.hurtSlow(so, HEART_DRAIN * dt);
      } else if (weaving) {
        const p = this.t * 3 + crowd.indexOf(so) / Math.max(1, crowd.length) * TAU, k = Math.min(1, dt * 7);
        so.x += (f.x + Math.cos(p) * WEAVE_R - so.x) * k; so.y += (f.y + Math.sin(p) * WEAVE_R * 0.8 - so.y) * k;
      } else {
        so.claw = 0;
        const c = this.up(owner, 'r') ? s.claws.find((k) => this.dist(k, so) < HEART_PULL_R && s.souls.filter((z) => z.claw === k.id).length < HEART_SOULS) : undefined;
        if (c) {
          const d = this.dist(c, so);
          if (d < 24) { so.claw = c.id; this.sfx('chain', so.x, 1.5, 0.3); } else { so.x += (c.x - so.x) / d * 75 * dt; so.y += (c.y - so.y) / d * 75 * dt; }
        } else this.drift(so, dt, 1);
      }
      if (so.x < b.left + 30 || so.x > b.right - 30) so.heading = Math.PI - so.heading;
      if (so.y < b.top + 40 || so.y > b.bottom - 30) so.heading = -so.heading;
      Object.assign(so, this.clamp(so.x, so.y, 30));
      if (Math.abs(so.x - x0) + Math.abs(so.y - y0) > 0.4) so.heading = Math.atan2(so.y - y0, so.x - x0);
    }
    for (const so of [...s.souls]) if (so.hp <= 0) this.killSoul(owner, so);
    s.links = s.links.filter((l) => this.soul(owner, l.soul));
    s.shields = s.shields.filter((h) => this.soul(owner, h.a) && this.soul(owner, h.b));
    // What the links give back.
    let heal = 0;
    for (const l of s.links) heal += LINK_HEAL * dt * (l.hot ? LINK_HEAL_HOT : 1) * (this.focus(owner, 'maiden') ? MAIDEN_HEAL : 1);
    s.healDebt = heal ? s.healDebt + heal : 0;
    if (s.healDebt >= 2 && this.alive(f)) { const n = Math.floor(s.healDebt); s.healDebt -= n; if (f.hp < f.maxHp) f.heal(n); }
  }

  /** Fading, as opposed to being struck: no flinch. */
  private hurtSlow(so: Soul, n: number): void { so.hp -= n; }
  private drift(so: Soul, dt: number, k: number): void {
    so.heading += (Math.sin(this.t * 0.7 + so.seed) * 0.9 + (Math.random() - 0.5) * 0.6) * dt;
    so.x += Math.cos(so.heading) * SOUL_DRIFT * k * dt; so.y += Math.sin(so.heading) * SOUL_DRIFT * k * dt;
  }

  // ── E: Soul Link ───────────────────────────────────────────────────────────

  private anchor(owner: Owner, idol: number): { x: number; y: number } {
    const i = idol ? this.side(owner).idols.find((k) => k.id === idol) : undefined;
    return i ?? this.fighter(owner);
  }

  /** Whatever E would take hold of from here: the free soul, or claw, nearest the cursor. */
  private pickLink(owner: Owner, tx: number, ty: number): Pick | null {
    const s = this.side(owner);
    let best: Pick | null = null, bd = Infinity;
    for (const so of s.souls) { const d = Math.hypot(so.x - tx, so.y - ty); if (d < bd && !this.isTied(owner, so.id)) { bd = d; best = { soul: so }; } }
    for (const c of s.claws) { const d = Math.hypot(c.x - tx, c.y - ty); if (d < bd && !c.trap && s.grip?.claw !== c) { bd = d; best = { claw: c }; } }
    return best;
  }

  doLink(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner), s = this.side(owner);
    if (!this.alive(f)) return;
    this.avatars[owner]?.play('punch', Math.atan2(ty - f.y, tx - f.x), 220);
    this.sfx('chain', f.x, 0.9, 0.9);
    if (!this.simulates(owner)) return;
    const pick = this.pickLink(owner, tx, ty);
    if (!pick) { f.resetCooldown(BIND_ID.link); return; }
    if (pick.claw) {
      s.grip = null; s.launch = null;
      s.fly = { claw: pick.claw, until: this.now + 1400 };
      f.reduceCooldown(BIND_ID.link, 1500);
      return;
    }
    const so = pick.soul, mine = s.links.find((l) => !l.idol);
    so.claw = 0;
    this.fx(owner).soulBound(so.x, so.y, BND.soul);
    this.stat(owner, 'soulsLinked');
    if (mine) s.links = s.links.filter((l) => l !== mine);
    // Linked Force: the one on you goes to the new soul instead.
    if (mine && this.up(owner, 'e')) {
      s.shields.push({ a: mine.soul, b: so.id, hot: false });
      if (s.shields.length > SHIELD_MAX) s.shields.shift();
      this.sfx('shield-up', f.x, 1.1, 0.6);
    } else s.links.push({ soul: so.id, idol: 0, hot: false });
  }

  /** Where one end of a soul shield belongs: between you and whoever is nearest. */
  private shieldSpot(owner: Owner, i: number, end: number): { x: number; y: number } {
    const f = this.fighter(owner), t = this.nearest(owner, f.x, f.y), a = t ? Math.atan2(t.y - f.y, t.x - f.x) : Math.atan2(this.side(owner).aimY - f.y, this.side(owner).aimX - f.x), out = SHIELD_OUT + i * 26;
    return this.clamp(f.x + Math.cos(a) * out - Math.sin(a) * SHIELD_HALF * end, f.y + Math.sin(a) * out + Math.cos(a) * SHIELD_HALF * end, 30);
  }

  /** Something of `holder`'s stands in a shot's way: a soul shield, or the whisps round a soulweaver. */
  private stopsShot(holder: Owner, x0: number, y0: number, x1: number, y1: number, r: number, dmg: number): boolean {
    const s = this.side(holder), f = this.fighter(holder);
    for (const h of s.shields) {
      const a = this.soul(holder, h.a), b = this.soul(holder, h.b);
      if (!a || !b) continue;
      const shot = { a: { x: x0, y: y0 }, b: { x: x1, y: y1 } } as Line, wall = { a, b } as unknown as Line;
      if (this.segDist(x1, y1, a.x, a.y, b.x, b.y) > r + 9 && !this.crosses(shot, wall, 0)) continue;
      if (this.simulates(holder)) { const n = Phaser.Math.Clamp(dmg * SHIELD_BITE, 2, 24) * (h.hot ? HOT_CLOCK : 1) / 2; this.hurtSoul(a, n); this.hurtSoul(b, n); }
      this.fx(holder).wardBlock(x1, y1);
      this.sfx('shield-absorb', x1, 1.3, 0.5);
      return true;
    }
    if (this.now < s.weaveUntil && s.whisps > 0 && this.alive(f) && this.segDist(f.x, f.y, x0, y0, x1, y1) <= WEAVE_R + r) {
      s.whisps--;
      this.fx(holder).soulPop(x1, y1, BND.soul);
      this.sfx('shield-absorb', x1, 1.7, 0.5);
      return true;
    }
    return false;
  }

  /** The hook, and the sweep each frame: shots in the shared group. */
  blocksProjectile(p: Projectile): boolean {
    if (!p.active || p.isHeal) return false;
    const holder: Owner = p.isFromPlayer ? 'npc' : 'player', s = this.side(holder);
    if ((!s.shields.length && this.now >= s.weaveUntil) || (holder === 'npc' && this.api.isInvasion)) return false;
    const body = p.body as Phaser.Physics.Arcade.Body | null, r = body ? Phaser.Math.Clamp(Math.min(body.halfWidth, body.halfHeight), 3, 14) : 4;
    if (!this.stopsShot(holder, p.x - (body?.deltaX() ?? 0), p.y - (body?.deltaY() ?? 0), p.x, p.y, r, p.damage)) return false;
    p.setActive(false).setVisible(false);
    body?.stop();
    return true;
  }

  // ── R: Chain Claw ──────────────────────────────────────────────────────────

  doClaw(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner), s = this.side(owner);
    if (!this.alive(f)) return;
    this.avatars[owner]?.play('flex');
    this.sfx('chain', tx, 0.6, 1);
    if (!this.simulates(owner)) return;
    const p = this.clamp(tx, ty, 30);
    s.claws.push({ id: this.seq++, x: p.x, y: p.y, born: this.now, left: CLAW_MS, whisp: false, hot: false, trap: null });
    if (s.claws.length > CLAW_MAX) this.dropClaw(owner, s.claws.find((c) => !c.trap) ?? s.claws[0]);
  }

  private dropClaw(owner: Owner, c: Claw): void {
    const s = this.side(owner);
    s.claws = s.claws.filter((k) => k !== c);
    if (s.grip?.claw === c) this.letGo(owner);
    if (s.fly?.claw === c) s.fly = null;
    this.fx(owner).shardBurst(c.x, c.y, false, 16, 0.7);
  }

  private letGo(owner: Owner): void { const s = this.side(owner); s.grip = null; s.regrabAt = this.now + REGRAB_MS; }

  private launch(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner), f = this.fighter(owner);
    if (!s.grip) return;
    this.letGo(owner);
    const a = Math.atan2(ty - f.y, tx - f.x);
    s.launch = { vx: Math.cos(a) * LAUNCH_SPEED, vy: Math.sin(a) * LAUNCH_SPEED, born: this.now };
    this.stat(owner, 'clawLaunches');
    this.avatars[owner]?.play('flex');
    this.sfx('whoosh', f.x, 0.9, 0.8); this.sfx('chain', f.x, 1.5, 0.5);
  }

  /** Whisp Heart: a soul died on this claw, and now you have hold of it. */
  private weave(owner: Owner, c: Claw): void {
    const s = this.side(owner), f = this.fighter(owner);
    if (!c.whisp) return;
    c.whisp = false;
    s.weaveUntil = this.now + WEAVE_MS;
    s.whisps = WEAVE_WHISPS + s.souls.filter((so) => !this.isTied(owner, so.id)).length;
    for (const so of s.souls) if (so.claw === c.id) so.claw = 0;
    this.fx(owner).eyesOpen(f.x, f.y);
    this.sfx('holy-chord', f.x, 1.3, 0.7);
  }

  private updateClaws(owner: Owner, dt: number): void {
    const s = this.side(owner), f = this.fighter(owner), now = this.now, sim = this.simulates(owner), ms = dt * 1000;
    for (const c of [...s.claws]) {
      const armed = now - c.born >= CLAW_ARM_MS;
      if (c.trap) {
        const tr = c.trap;
        tr.left -= ms;
        if (tr.left <= 0 || !this.alive(tr.f)) { if (sim) { s.trapRest.set(tr.f, now + TRAP_REST_MS); this.dropClaw(owner, c); } else c.trap = null; continue; }
        if (!tr.f.netGhost) {
          const d = this.dist(tr.f, c);
          if (d > TRAP_SLACK) this.moveBody(tr.f, c.x + (tr.f.x - c.x) / d * TRAP_SLACK, c.y + (tr.f.y - c.y) / d * TRAP_SLACK);
        }
        if (c.whisp && now >= tr.tickAt) { tr.tickAt = now + WHISP_TICK_MS; this.hurt(owner, tr.f, WHISP_DMG, c.x, c.y, true); this.fx(owner).soulPop(tr.f.x + (Math.random() - 0.5) * 24, tr.f.y + (Math.random() - 0.5) * 24, BND.soul); }
        continue;
      }
      if (!sim) continue;
      if (s.grip?.claw !== c) c.left -= ms * (c.hot ? HOT_CLOCK : 1);
      if (c.left <= 0) { this.dropClaw(owner, c); continue; }
      if (!armed) continue;
      const v = this.bindable(owner).find((t) => !t.unstoppable && now >= (s.trapRest.get(t) ?? 0) && this.dist(t, c) <= CLAW_R + this.bodyR(t) * 0.4);
      if (v && s.grip?.claw !== c) {
        c.trap = { f: v, left: c.hot ? TRAP_MS_HOT : TRAP_MS, tickAt: now };
        this.hurt(owner, v, TRAP_DMG, c.x, c.y);
        this.sfx('clang', c.x, 0.7, 0.8);
        if (s.fly?.claw === c) s.fly = null;
        continue;
      }
      const flying = s.fly?.claw === c;
      if (this.alive(f) && !s.grip && (flying || (now >= s.regrabAt && !s.launch)) && this.dist(f, c) <= CLAW_R) {
        s.grip = { claw: c, since: now }; s.fly = null; s.launch = null;
        this.sfx('clang', c.x, 1.3, 0.6);
        // A button already down is a dagger being thrown, not a jump.
        if (owner === 'player' && this.api.pointer.leftButtonDown()) this.lmbSpent = true;
        this.weave(owner, c);
      }
    }
    if (!sim) return;
    if (s.fly && now >= s.fly.until) s.fly = null;
    if (s.launch && now >= s.launch.born + LAUNCH_MS) s.launch = null;
    if (s.grip) {
      if (now - s.grip.since > GRIP_MS || !this.alive(f)) this.letGo(owner);
      else { const c = s.grip.claw, k = Math.min(1, dt * 18); this.moveBody(f, f.x + (c.x - f.x) * k, f.y + (c.y + 8 - f.y) * k); }
    }
    if (owner === 'npc') { const v = this.drive('npc'); if (v) (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(v.vx, v.vy); }
  }

  /** The velocity a claw is giving its owner, or null when their legs are their own. */
  private drive(owner: Owner): { vx: number; vy: number } | null {
    const s = this.side(owner), f = this.fighter(owner);
    if (s.fly) { const d = this.dist(s.fly.claw, f) || 1, v = Math.min(FLY_SPEED, d * 30); return { vx: (s.fly.claw.x - f.x) / d * v, vy: (s.fly.claw.y - f.y) / d * v }; }
    if (s.grip) return { vx: 0, vy: 0 };
    if (s.launch) { const u = (this.now - s.launch.born) / LAUNCH_MS, k = Math.max(0.25, 1 - u * u); return { vx: s.launch.vx * k, vy: s.launch.vy * k }; }
    return null;
  }
  playerVelocity(_speed: number): { vx: number; vy: number } | null { return this.isBind('player') ? this.drive('player') : null; }
  /** Caught by a claw or swung on a taut chain, there is no dodging. */
  isPlayerControlLost(): boolean { const s = this.sides.npc, me = this.api.player; return s.claws.some((c) => c.trap?.f === me) || s.flogs.some((k) => k.taut && k.f === me); }

  // ── F: Positional Bind ─────────────────────────────────────────────────────

  doFlog(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner), s = this.side(owner);
    if (!this.alive(f)) return;
    const ang = Math.atan2(ty - f.y, tx - f.x), inArc = (p: { x: number; y: number }, pad: number): boolean => {
      const d = this.dist(p, f);
      return d <= FLOG_REACH + pad && (d < 30 || Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(p.y - f.y, p.x - f.x) - ang)) <= FLOG_HALF + pad / Math.max(d, 40));
    };
    s.swing = { ang, at: this.now };
    this.avatars[owner]?.play('sweep', ang, FLOG_SWING_MS);
    this.sfx('whoosh', f.x, 1.1, 0.8); this.sfx('chain', f.x, 1.7, 0.7);
    if (!this.simulates(owner)) return;
    const hold = this.bindable(owner);
    for (const t of this.targetsOf(owner)) {
      if (!inArc(t, this.bodyR(t))) continue;
      this.hurt(owner, t, FLOG_DMG, f.x, f.y);
      this.fx(owner).daggerHit(t.x, t.y, ang, false);
      this.stat(owner, 'flogHits');
      if (!hold.includes(t) || !this.alive(t)) continue;
      s.flogs = s.flogs.filter((k) => k.f !== t);
      s.flogs.push({ f: t, left: this.focus(owner, 'choke') ? CHOKE_MS : FLOG_MS, held: 0, taut: false, idol: 0, len: this.dist(t, f), hot: false, px: t.x, py: t.y, vx: 0, vy: 0, tickAt: this.now + CHOKE_TICK_MS, wallAt: 0 });
    }
    // Vile Flog: the souls get it too, and you drink what comes off them.
    if (this.up(owner, 'f')) for (const so of s.souls) if (inArc(so, 12)) { this.hurtSoul(so, VILE_SOUL_DMG); this.fx(owner).soulOffered(so.x, so.y, f.x, f.y, BND.soul); f.heal(VILE_HEAL); }
  }

  /** F again: every flog bind on you pulled tight. */
  private pullTaut(owner: Owner): boolean {
    const s = this.side(owner), f = this.fighter(owner), mine = this.up(owner, 'f') && this.canAct(f) ? s.flogs.filter((k) => !k.taut && !k.idol) : [];
    for (const k of mine) Object.assign(k, { taut: true, left: Math.max(k.left, TAUT_MS), len: this.dist(k.f, f), px: k.f.x, py: k.f.y, vx: 0, vy: 0 });
    if (mine.length) this.sfx('chain', f.x, 0.5, 1);
    return mine.length > 0;
  }

  private updateFlogs(owner: Owner, dt: number): void {
    const s = this.side(owner), f = this.fighter(owner), now = this.now, sim = this.simulates(owner), b = this.api.bounds;
    let dx = f.x - s.lastX, dy = f.y - s.lastY;
    if (!(Math.hypot(dx, dy) <= DRAG_MAX)) dx = dy = 0;
    s.lastX = f.x; s.lastY = f.y;
    s.flogs = s.flogs.filter((k) => {
      k.left -= dt * 1000 * (k.hot ? HOT_CLOCK : 1);
      k.held += dt * 1000;
      if (k.left <= 0 || (sim && k.held >= FLOG_CAP_MS) || !this.alive(k.f) || !this.alive(f)) return false;
      if (sim && this.focus(owner, 'choke') && now >= k.tickAt) { k.tickAt = now + CHOKE_TICK_MS; this.hurt(owner, k.f, CHOKE_TICK_DMG, f.x, f.y, true); }
      const t = k.f, x0 = k.px, y0 = k.py;
      if (!t.netGhost) {
        if (k.idol) {
          const a = this.anchor(owner, k.idol), d = this.dist(a, t), len = k.taut ? TAUT_LEN * 0.6 : IDOL_LEASH;
          if (d > len) { const go = Math.max(len, d - 520 * dt); this.moveBody(t, a.x + (t.x - a.x) / d * go, a.y + (t.y - a.y) / d * go); }
        } else if (k.taut) {
          // A ball on a chain: it keeps its speed, and the chain only ever lets it be so far away.
          k.len += (TAUT_LEN - k.len) * Math.min(1, dt * 6);
          const damp = Math.pow(TAUT_DAMP, dt);
          let x = t.x + k.vx * dt, y = t.y + k.vy * dt;
          const d = Math.hypot(x - f.x, y - f.y) || 1;
          x = f.x + (x - f.x) / d * k.len; y = f.y + (y - f.y) / d * k.len;
          const v = Phaser.Math.Clamp(Math.hypot(x - t.x, y - t.y) / dt, 0.001, 1e6), cap = Math.min(1, TAUT_MAX_V / v) * damp;
          k.vx = (x - t.x) / dt * cap; k.vy = (y - t.y) / dt * cap;
          this.moveBody(t, x, y);
        } else if (dx || dy) this.moveBody(t, t.x + dx, t.y + dy);
      }
      // How hard it is going, read off where it has been: true on either machine.
      const v = Math.hypot(t.x - x0, t.y - y0) / Math.max(dt, 0.001), r = this.bodyR(t);
      k.px = t.x; k.py = t.y;
      if (!sim || !k.taut || k.idol) return true;
      const speed = Math.max(v, Math.hypot(k.vx, k.vy));
      if (speed < WALL_V || now < k.wallAt) return true;
      const wall = t.x <= b.left + r + 3 || t.x >= b.right - r - 3 || t.y <= b.top + r + 3 || t.y >= b.bottom - r - 3;
      const bowled = this.bindable(owner).find((o) => o !== t && this.dist(o, t) <= r + this.bodyR(o) + 4);
      if (!wall && !bowled) return true;
      k.wallAt = now + 600;
      if (wall) { k.vx *= -0.4; k.vy *= -0.4; this.hurt(owner, t, Math.min(WALL_DMG_MAX, WALL_DMG + speed * 0.02), t.x, t.y); }
      if (bowled) { this.hurt(owner, bowled, BALL_DMG, t.x, t.y); this.hurt(owner, t, BALL_DMG * 0.5, bowled.x, bowled.y); }
      this.fx(owner).shardBurst(t.x, t.y, false);
      this.sfx('quake', t.x, 1.4, 0.6);
      return true;
    });
  }

  // ── Q: Final Bind ──────────────────────────────────────────────────────────

  private pickFinal(owner: Owner, tx: number, ty: number): { f?: Fighter; soul?: Soul } | null {
    const me = this.fighter(owner);
    let best: { f?: Fighter; soul?: Soul } | null = null, bd = Infinity;
    for (const f of this.bindable(owner)) { const d = Math.hypot(f.x - tx, f.y - ty); if (d < bd && this.dist(f, me) <= FINAL_REACH) { bd = d; best = { f }; } }
    if (this.up(owner, 'q')) for (const so of this.side(owner).souls) { const d = Math.hypot(so.x - tx, so.y - ty); if (d < bd) { bd = d; best = { soul: so }; } }
    return best;
  }

  doFinal(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner), s = this.side(owner);
    if (!this.alive(f)) return;
    this.avatars[owner]?.play('slam', Math.atan2(ty - f.y, tx - f.x), 360);
    this.sfx('nightmare', f.x, 0.8, 0.9); this.sfx('chain', f.x, 0.5, 1);
    if (!this.simulates(owner)) return;
    const pick = this.pickFinal(owner, tx, ty);
    if (!pick) { f.resetCooldown(BIND_ID.final); return; }
    if (pick.f) { s.final = { f: pick.f, left: this.focus(owner, 'hatred') ? HATE_FINAL_MS : FINAL_MS, idol: 0, hot: false }; this.fx(owner).revenantStreak(f.x, f.y, pick.f.x, pick.f.y); return; }
    const so = pick.soul!;
    s.souls = s.souls.filter((k) => k !== so);
    s.links = s.links.filter((l) => l.soul !== so.id); s.shields = s.shields.filter((h) => h.a !== so.id && h.b !== so.id);
    this.raiseRev(owner, so.x, so.y, REV_MS);
  }

  /** Two Final Binds on each other cancel out; otherwise one hit would go back and forth for ever. */
  private finalOn(owner: Owner): Final | null {
    const mine = this.side(owner).final, theirs = this.side(this.other(owner)).final;
    return mine && this.alive(mine.f) && !(theirs && theirs.f === this.fighter(owner) && mine.f === this.fighter(this.other(owner))) ? mine : null;
  }

  /** `Fighter.bindHitFilter`: what is left of a hit once whoever you are bound to has had their share. */
  private takeHit(owner: Owner, amount: number, _opts?: DamageOpts): number {
    const s = this.side(owner), me = this.fighter(owner);
    if (this.passing || amount <= 0) return amount;
    if (s.rev?.body && me.waxHitPart === s.rev.body) s.rev.hurtUntil = this.now + REV_HURT_MS;
    const fin = this.finalOn(owner);
    if (fin) {
      const n = Math.max(1, Math.round(amount * (fin.hot ? FINAL_HOT : 1) * (this.focus(owner, 'hatred') ? HATE_FINAL_MULT : 1)));
      this.pending.push(() => {
        if (!this.alive(fin.f)) return;
        Fighter.dealEffect(fin.f, n, { source: me, sourceX: me.x, sourceY: me.y });
        this.fx(owner).shardBurst(fin.f.x, fin.f.y, true, 16, 0.6);
        this.stat(owner, 'finalDamage', n);
      });
      return 0;
    }
    if (!s.links.length) return amount;
    const left = amount * (s.links.some((l) => l.hot) ? LINK_TAKEN_HOT : LINK_TAKEN), share = left / (s.links.length + 1);
    for (const l of s.links) this.hurtSoul(this.soul(owner, l.soul), share * (this.focus(owner, 'hatred') ? HATE_SOUL_TAKEN : 1));
    return Math.max(1, Math.round(share));
  }

  private flushPending(): void {
    if (!this.pending.length) return;
    const jobs = this.pending;
    this.pending = [];
    this.passing = true;
    try { for (const j of jobs) j(); } finally { this.passing = false; }
  }

  // ── Q+: Wrathful Revenant ──────────────────────────────────────────────────

  private raiseRev(owner: Owner, x: number, y: number, ms: number): void {
    this.endRev(owner);
    const now = this.now;
    const rev: Rev = { body: null, x, y, nx: x, ny: y, ang: 0, left: ms, state: 'stalk', at: now + 700, tx: x, ty: y, hit: new Set(), hurtUntil: 0, volleyAt: now + 500, volleys: 0, seed: Math.random() * 99 };
    // A co-op ally's is only a picture here.
    if (owner === 'player' || !this.api.isInvasion) {
      const body = rev.body = new TroopBody(this.api.scene, x, y, 'Wrathful Revenant', BND.rune, 99_999, 17);
      body.netAuthoritativeDamage = owner === 'player' && this.duelOnline;
      body.onStruck = (lost, opts) => this.revStruck(owner, rev, lost, opts);
      if (owner === 'npc') this.api.addEnemyBody(body);
      else { this.api.player.bodySections.push(body); this.api.addPlayerPart(body); }
    }
    this.side(owner).rev = rev;
    this.fx(owner).revenantRise(x, y);
    this.sfx('nightmare', x, 1.1, 0.8);
  }

  /** What it is struck for, you are struck for. */
  private revStruck(owner: Owner, rev: Rev, lost: number, opts?: DamageOpts): void {
    if (rev.body) rev.body.hp = rev.body.maxHp;
    rev.hurtUntil = this.now + REV_HURT_MS;
    if (this.simulates(owner)) { const f = this.fighter(owner); if (this.alive(f)) f.takeDamage(lost, { source: opts?.source, sourceX: opts?.sourceX, sourceY: opts?.sourceY, dot: opts?.dot }); }
    else if (this.duelOnline) this.api.broadcast(`bnd-rh:${Math.round(lost)}`);
  }

  private endRev(owner: Owner, quiet = false): void {
    const s = this.side(owner), rev = s.rev;
    s.rev = null;
    if (!rev) return;
    const body = rev.body, me = this.api.player;
    if (body) {
      if (!quiet) { if (owner === 'npc') this.api.removeEnemyBody(body); else this.api.removePlayerPart(body); }
      if (me) me.bodySections = me.bodySections.filter((k) => k !== body);
      if (body.active) body.destroy();
    }
    if (!quiet && this.simulates(owner)) this.killSoul(owner, { id: this.seq++, x: rev.x, y: rev.y, nx: rev.x, ny: rev.y, heading: 0, hp: 0, seed: rev.seed, hurtAt: 0, claw: 0 });
  }

  private updateRev(owner: Owner, dt: number): void {
    const s = this.side(owner), r = s.rev, now = this.now, f = this.fighter(owner);
    if (!r) return;
    r.left -= dt * 1000;
    if (!this.simulates(owner)) { const k = Math.min(1, dt * 12); r.x += (r.nx - r.x) * k; r.y += (r.ny - r.y) * k; r.body?.place(r.x, r.y); if (r.left < -600) this.endRev(owner); return; }
    if (r.left <= 0 || !this.alive(f)) { this.endRev(owner); return; }
    const slow = now < r.hurtUntil ? REV_HURT_SPEED : 1, t = this.nearest(owner, r.x, r.y), mult = graftDamageMult(r), x0 = r.x, y0 = r.y;
    if (r.state === 'dash') {
      const d = Math.hypot(r.tx - r.x, r.ty - r.y), step = Math.min(d, REV_DASH * slow * dt);
      if (d > 0.5) { r.x += (r.tx - r.x) / d * step; r.y += (r.ty - r.y) / d * step; }
      for (const v of this.targetsOf(owner)) if (!r.hit.has(v) && this.segDist(v.x, v.y, x0, y0, r.x, r.y) <= REV_HIT_R + this.bodyR(v) * 0.6) { r.hit.add(v); this.hurt(owner, v, REV_DMG * mult, x0, y0); this.fx(owner).daggerHit(v.x, v.y, r.ang, true); }
      if (d - step < 2) { r.state = 'stalk'; r.at = now + REV_EVERY_MS / slow; this.fx(owner).revenantStreak(r.x - Math.cos(r.ang) * 160, r.y - Math.sin(r.ang) * 160, r.x, r.y); }
    } else if (t) {
      r.ang = Math.atan2(t.y - r.y, t.x - r.x);
      if (r.state === 'wind') {
        if (now >= r.at) {
          const to = this.clamp(t.x + Math.cos(r.ang) * REV_OVER, t.y + Math.sin(r.ang) * REV_OVER, 14);
          Object.assign(r, { state: 'dash', tx: to.x, ty: to.y, hit: new Set() });
          this.sfx('space-slash', r.x, 0.7, 0.6);
        }
      } else {
        const a = r.ang + Math.PI + Math.sin(this.t * 0.9 + r.seed) * 0.7, wx = t.x + Math.cos(a) * REV_KEEP, wy = t.y + Math.sin(a) * REV_KEEP, d = Math.hypot(wx - r.x, wy - r.y), step = Math.min(d, REV_SPEED * slow * dt);
        if (d > 1) { r.x += (wx - r.x) / d * step; r.y += (wy - r.y) / d * step; }
        if (now >= r.volleyAt) { r.volleyAt = now + REV_VOLLEY_MS / slow; this.revVolley(owner, r, mult); }
        if (now >= r.at) { r.state = 'wind'; r.at = now + REV_WIND_MS / slow; }
      }
    }
    Object.assign(r, this.clamp(r.x, r.y, 14));
    r.body?.place(r.x, r.y);
  }

  private revVolley(owner: Owner, r: Rev, mult: number): void {
    r.volleys++;
    for (let i = 0; i < REV_VOLLEY; i++) this.frag(owner, r.x, r.y, r.ang + (i - (REV_VOLLEY - 1) / 2) * 0.12, REV_SHOT_DMG * mult, FRAG_LIFE_MS * 1.2, true);
    this.sfx('zap', r.x, 0.7, 0.35);
  }

  // ── Mastery: Unbroken Binds ────────────────────────────────────────────────

  /** Every bind this side has, as a line. */
  private linesOf(owner: Owner): Line[] {
    const s = this.side(owner), out: Line[] = [], top = this.api.bounds.top - 2;
    for (const l of s.links) { const so = this.soul(owner, l.soul); if (so) out.push({ bind: l, look: 'soul', a: this.anchor(owner, l.idol), b: so, idol: l.idol, on: null }); }
    for (const h of s.shields) { const a = this.soul(owner, h.a), b = this.soul(owner, h.b); if (a && b) out.push({ bind: h, look: 'shield', a, b, idol: 0, on: null }); }
    for (const c of s.claws) out.push({ bind: c, look: 'claw', a: { x: c.x, y: top }, b: c, idol: 0, on: c.trap?.f ?? null });
    for (const k of s.flogs) out.push({ bind: k, look: k.taut ? 'taut' : 'flog', a: this.anchor(owner, k.idol), b: k.f, idol: k.idol, on: k.f });
    if (s.final) out.push({ bind: s.final, look: 'final', a: this.anchor(owner, s.final.idol), b: s.final.f, idol: s.final.idol, on: s.final.f });
    return out;
  }

  /** Two binds overlap when they cross, hang from one idol, or run to the same body from the same place. */
  private markOverlaps(owner: Owner): void {
    if (!this.simulates(owner)) return;
    const s = this.side(owner), lines = this.linesOf(owner), on = this.mastered(owner);
    for (const l of lines) l.bind.hot = on && lines.some((o) => o !== l && ((l.idol > 0 && l.idol === o.idol) || (!!l.on && l.on === o.on && l.idol === o.idol && l.look !== 'claw' && o.look !== 'claw') || this.crosses(l, o)));
    if (!on) return;
    for (const t of this.targetsOf(owner)) {
      if (this.now < (s.hotAt.get(t) ?? 0)) continue;
      const l = lines.find((k) => k.bind.hot && k.on !== t && this.segDist(t.x, t.y, k.a.x, k.a.y, k.b.x, k.b.y) <= HOT_R + this.bodyR(t) * 0.6);
      if (!l) continue;
      s.hotAt.set(t, this.now + HOT_TICK_MS);
      this.hurt(owner, t, HOT_DMG, t.x, t.y, true);
      this.fx(owner).shardBurst(t.x, t.y, true, 16, 0.5);
    }
  }

  private untied(owner: Owner): { idol: number }[] {
    const s = this.side(owner);
    return [...s.links, ...s.flogs, ...(s.final ? [s.final] : [])].filter((k) => !k.idol);
  }

  private idolNear(owner: Owner): Idol | null {
    const f = this.fighter(owner);
    return this.mastered(owner) ? this.side(owner).idols.find((i) => this.dist(i, f) <= IDOL_USE_R) ?? null : null;
  }

  /** E beside an idol: everything tied to you is tied to it. */
  private tieToIdol(owner: Owner): boolean {
    const i = this.idolNear(owner), mine = i ? this.untied(owner) : [];
    if (!i || !mine.length || !this.canAct(this.fighter(owner))) return false;
    for (const k of mine) k.idol = i.id;
    this.fx(owner).soulBound(i.x, i.y, BND.gold);
    this.sfx('chain', i.x, 0.7, 1); this.sfx('holy-chord', i.x, 0.8, 0.5);
    return true;
  }

  private updateIdols(owner: Owner): void {
    const s = this.side(owner), now = this.now, b = this.api.bounds;
    if (!this.simulates(owner)) return;
    const tied = (i: Idol): boolean => s.links.some((l) => l.idol === i.id) || s.flogs.some((k) => k.idol === i.id) || s.final?.idol === i.id;
    s.idols = s.idols.filter((i) => tied(i) || now < i.until);
    for (const k of [...s.links, ...s.flogs, ...(s.final ? [s.final] : [])]) if (k.idol && !s.idols.some((i) => i.id === k.idol)) k.idol = 0;
    if (!this.mastered(owner) || now < s.nextIdolAt) return;
    s.nextIdolAt = now + IDOL_EVERY_MS;
    if (s.idols.length >= IDOL_MAX) return;
    for (let n = 0; n < 8; n++) {
      const x = Phaser.Math.Between(b.left + 90, b.right - 90), y = Phaser.Math.Between(b.top + 120, b.bottom - 80);
      if (s.idols.some((i) => Math.hypot(i.x - x, i.y - y) < 200)) continue;
      s.idols.push({ id: this.seq++, x, y, born: now, until: now + IDOL_LIFE_MS });
      return;
    }
  }

  // ── Mastery: Offer (C) ─────────────────────────────────────────────────────

  private offering(owner: Owner): Corpse[] { const f = this.fighter(owner); return this.side(owner).corpses.filter((c) => this.dist(c, f) <= OFFER_R); }

  private offer(owner: Owner): boolean {
    const s = this.side(owner), f = this.fighter(owner), dead = this.offering(owner);
    if (this.now < s.offerAt || !dead.length || !this.alive(f) || !this.canAct(f)) return false;
    s.offerAt = this.now + OFFER_CD_MS;
    s.corpses = s.corpses.filter((c) => !dead.includes(c));
    for (const c of dead) this.fx(owner).soulOffered(c.x, c.y, f.x, f.y, BND.soul);
    this.offerFx(owner, f.x, f.y);
    this.relay(owner, `bnd-of:${Math.round(f.x)}:${Math.round(f.y)}`);
    const r = splashOf(f, OFFER_R), dmg = OFFER_DMG + OFFER_PER * dead.length;
    for (const t of this.targetsOf(owner)) if (this.dist(t, f) <= r + this.bodyR(t) * 0.5) this.hurt(owner, t, dmg, f.x, f.y);
    this.api.notifyAoe(f.x, f.y, r, owner, dmg);
    if (!this.god.awake(owner)) s.faith = Math.min(1, s.faith + FAITH_PER * dead.length);
    if (s.faith >= 1 && !this.god.awake(owner)) { this.god.rise(owner); s.godWas = true; }
    return true;
  }

  private offerFx(owner: Owner, x: number, y: number): void {
    this.fx(owner).darkBlast(x, y, OFFER_R);
    this.avatars[owner]?.play('flex');
    this.sfx('black-hole', x, 1.2, 0.8); this.sfx('holy-chord', x, 0.6, 0.7);
  }

  private updateFaith(owner: Owner, dt: number): void {
    const s = this.side(owner);
    if (this.isBind(owner) && !s.curse && this.simulates(owner)) s.curse = CURSE_IDS[Math.floor(Math.random() * CURSE_IDS.length)];
    if (!this.simulates(owner)) return;
    if (s.godWas && !this.god.awake(owner)) { s.godWas = false; s.faith = FAITH_AFTER; }
    // Half way it is gone; past that it is a blessing. Never at once.
    const want = this.mastered(owner) ? 1 - 2 * s.faith : 1, step = FAITH_DRIFT * dt;
    s.strength += Phaser.Math.Clamp(want - s.strength, -step, step);
  }

  // ── What Bind puts on bodies ───────────────────────────────────────────────

  /** The one writer of every multiplier Bind owns: the curse (or blessing), a flog's shared curse, claws, whisps. */
  private applyMultipliers(): void {
    type Acc = { inc: number; out: number; cd: number; spd: number };
    const acc = new Map<Fighter, Acc>(), get = (f: Fighter): Acc => { let a = acc.get(f); if (!a) acc.set(f, a = { inc: 1, out: 1, cd: 1, spd: 1 }); return a; };
    const curse = (f: Fighter, id: CurseId, k: number): void => {
      const a = get(f), v = CURSE_MAX * k;
      if (id === 'shackled') a.spd *= 1 - v; else if (id === 'brittle') a.inc *= 1 + v; else if (id === 'feeble') a.out *= 1 - v; else a.cd *= 1 + v;
    };
    for (const owner of BOTH) {
      const s = this.side(owner), f = this.fighter(owner);
      if (!f) continue;
      if (this.isBind(owner) && s.curse) curse(f, s.curse, s.strength);
      if (this.now < s.weaveUntil) get(f).spd *= WEAVE_SPEED;
      for (const k of s.flogs) {
        if (s.curse) curse(k.f, s.curse, (this.focus(owner, 'choke') ? CHOKE_CURSE : 1) * (k.hot ? 1.5 : 1));
        get(k.f).spd *= k.idol ? 0.8 : k.taut ? TAUT_OWN_SPEED : FLOG_OWN_SPEED;
      }
      for (const c of s.claws) if (c.trap) { get(c.trap.f).spd *= 0.35; if (c.whisp) get(c.trap.f).inc *= WHISP_VULN; }
    }
    for (const f of this.touched) if (!acc.has(f)) { this.clearBody(f); this.touched.delete(f); }
    this.speeds.clear();
    for (const [f, a] of acc) {
      this.touched.add(f);
      f.bindIncomingMult = a.inc; f.bindOutgoingMult = a.out; f.bindCooldownMult = a.cd; f.bindSlowMult = a.spd;
      this.speeds.set(f, a.spd);
    }
  }

  getPlayerSpeedMult(): number { return this.speeds.get(this.api.player) ?? 1; }
  getNpcSpeedMult(): number { return this.speeds.get(this.api.npc) ?? 1; }

  // ── Per frame ──────────────────────────────────────────────────────────────

  update(_time: number, delta: number): void {
    const idle = (o: Owner): boolean => { const s = this.side(o); return !this.isBind(o) && !s.rev && !s.souls.length && !s.corpses.length; };
    if (idle('player') && idle('npc') && !this.touched.size && !this.daggers.length) return;
    this.ensure();
    const dt = Math.max(0.001, Math.min(delta, 50) / 1000);
    this.t += dt;
    for (const o of BOTH) {
      const s = this.side(o), f = this.fighter(o);
      if (!f) continue;
      f.bindHitFilter = this.isBind(o) && this.simulates(o) ? (n, opts) => this.takeHit(o, n, opts) : null;
      // Splice or Mirror moved on to something else: what was tied comes undone.
      if (!this.isBind(o) && s.curse) { this.endRev(o); this.sides[o] = makeSide(); continue; }
      this.updateFaith(o, dt);
      this.updateSouls(o, dt);
      this.updateClaws(o, dt);
      this.updateFlogs(o, dt);
      if (s.final) { s.final.left -= dt * 1000 * (s.final.hot ? HOT_CLOCK : 1); if (s.final.left <= 0 || !this.alive(s.final.f) || !this.alive(f)) s.final = null; }
      this.updateRev(o, dt);
      this.updateIdols(o);
      this.markOverlaps(o);
      this.god.update(o, dt);
    }
    for (const obj of this.api.projectiles.getChildren()) this.blocksProjectile(obj as Projectile);
    this.updateDaggers(dt);
    this.updateSlams();
    this.flushPending();
    this.applyMultipliers();
    if (this.api.isOnline && this.isBind('player') && this.now >= this.netAt) { this.netAt = this.now + NET_MS; this.api.broadcast(`bnd-w:${this.wire()}`); }
    this.draw(delta);
    this.showStatus();
  }

  // ── Online ─────────────────────────────────────────────────────────────────

  private wire(): string {
    const s = this.sides.player, R = Math.round, H = (b: { hot: boolean }): number => (b.hot ? 1 : 0), foe = this.api.npc, k = s.flogs.find((x) => x.f === foe), r = s.rev;
    return JSON.stringify({
      c: s.curse ? CURSE_IDS.indexOf(s.curse) : -1, k: R(s.strength * 100), b: R(s.faith * 100),
      s: s.souls.map((o) => [o.id, R(o.x), R(o.y), R(o.hp), this.now - o.hurtAt < 200 ? 1 : 0]),
      d: s.corpses.map((o) => [o.id, R(o.x), R(o.y), Number.isFinite(o.until) ? R(o.until - this.now) : -1]),
      l: s.links.map((o) => [o.soul, o.idol, H(o)]), h: s.shields.map((o) => [o.a, o.b, H(o)]),
      w: s.claws.map((o) => [o.id, R(o.x), R(o.y), R(this.now - o.born), o.whisp ? 1 : 0, H(o), o.trap?.f === foe ? R(o.trap.left) : 0]),
      i: s.idols.map((o) => [o.id, R(o.x), R(o.y)]),
      f: k ? [R(k.left), k.taut ? 1 : 0, k.idol, H(k)] : 0, q: s.final?.f === foe ? [R(s.final.left), s.final.idol, H(s.final)] : 0,
      r: r ? [R(r.x), R(r.y), R(r.left), r.state === 'wind' ? 1 : r.state === 'dash' ? 2 : 0, r.volleys, this.now < r.hurtUntil ? 1 : 0] : 0,
      v: [R(Math.max(0, s.weaveUntil - this.now)), s.whisps], g: this.god.wire('player'),
    });
  }

  /** An opponent's arena is the mirror of this one; a co-op ally's is the same one. */
  private netX(x: number): number { return this.api.isInvasion ? x : this.api.width - x; }

  private hear(json: string): void {
    interface W { c: number; k: number; b: number; s: number[][]; d: number[][]; l: number[][]; h: number[][]; w: number[][]; i: number[][]; f: number[] | 0; q: number[] | 0; r: number[] | 0; v: number[]; g: number[][] | 0 }
    let m: W;
    try { m = JSON.parse(json) as W; } catch { return; }
    const s = this.sides.npc, now = this.now, me = this.api.player, mx = (x: number): number => this.netX(x);
    s.curse = CURSE_IDS[m.c] ?? null; s.strength = Phaser.Math.Clamp(m.k / 100, -1, 1); s.faith = m.b / 100;
    s.souls = m.s.map(([id, x, y, hp, hit]) => {
      const o = s.souls.find((k) => k.id === id) ?? { id, x: mx(x), y, nx: 0, ny: 0, heading: 0, hp, seed: id * 1.7, hurtAt: -1e9, claw: 0 };
      o.nx = mx(x); o.ny = y; o.hp = hp; if (hit) o.hurtAt = now;
      return o;
    });
    s.corpses = m.d.map(([id, x, y, ms]) => ({ id, x: mx(x), y, seed: id * 1.7, until: ms < 0 ? Infinity : now + ms }));
    s.links = m.l.map(([soul, idol, hot]) => ({ soul, idol, hot: !!hot }));
    s.shields = m.h.map(([a, b, hot]) => ({ a, b, hot: !!hot }));
    s.claws = m.w.map(([id, x, y, age, whisp, hot, trap]) => {
      const o = s.claws.find((k) => k.id === id) ?? { id, x: mx(x), y, born: now - age, left: CLAW_MS, whisp: false, hot: false, trap: null };
      o.whisp = !!whisp; o.hot = !!hot; o.trap = trap > 0 ? { f: me, left: trap, tickAt: Infinity } : null;
      return o;
    });
    s.idols = m.i.map(([id, x, y]) => s.idols.find((k) => k.id === id) ?? { id, x: mx(x), y, born: now, until: Infinity });
    if (m.f) {
      const [left, taut, idol, hot] = m.f, o = s.flogs[0] ?? { f: me, left, held: 0, taut: false, idol, len: 0, hot: false, px: me.x, py: me.y, vx: 0, vy: 0, tickAt: Infinity, wallAt: 0 };
      if (taut && !o.taut) Object.assign(o, { len: this.dist(me, this.api.npc), vx: 0, vy: 0 });
      Object.assign(o, { left, taut: !!taut, idol, hot: !!hot });
      s.flogs = [o];
    } else s.flogs = [];
    s.final = m.q ? { f: me, left: m.q[0], idol: m.q[1], hot: !!m.q[2] } : null;
    if (m.r) {
      const [x, y, left, st, volleys, hit] = m.r;
      if (!s.rev) { this.raiseRev('npc', mx(x), y, left); s.rev!.volleys = volleys; }
      const r = s.rev!;
      Object.assign(r, { nx: mx(x), ny: y, left, state: st === 2 ? 'dash' : st ? 'wind' : 'stalk', hurtUntil: hit ? now + 250 : 0, ang: Math.atan2(me.y - y, me.x - (mx(x))) });
      if (volleys > r.volleys) { this.revVolley('npc', r, 1); r.volleys = volleys; }
    } else this.endRev('npc');
    s.weaveUntil = now + m.v[0]; s.whisps = m.v[1];
    this.god.hear('npc', m.g, mx, !this.api.isInvasion);
  }

  replayNet(id: string): boolean {
    if (!id.startsWith('bnd-')) return false;
    if (id.startsWith('bnd-w:')) { if (this.isBind('npc')) { this.ensure(); this.hear(id.slice(6)); } return true; }
    const [head, ...n] = id.split(':'), v = n.map(Number);
    if (v.some((k) => !Number.isFinite(k))) return true;
    if (head === 'bnd-pop') this.detonate('npc');
    else if (head === 'bnd-sl' && v.length === 4) this.throwSlam('npc', this.netX(v[0]), v[1], this.netX(v[2]), v[3]);
    else if (head === 'bnd-of' && v.length === 2) this.offerFx('npc', this.netX(v[0]), v[1]);
    else if (head === 'bnd-rh' && this.duelOnline) {
      // Their blow on our revenant, already worked out on their machine.
      const r = this.sides.player.rev, me = this.api.player;
      if (r && v[0] > 0) { r.hurtUntil = this.now + REV_HURT_MS; me.takeDamage(v[0], { netApplied: true, source: this.api.npc }); }
    }
    return true;
  }

  // ── Other elements' business ───────────────────────────────────────────────

  /** Memory's Rebirth: what has been built up is partly undone. */
  rebirthDrain(owner: Owner): string | null {
    const s = this.side(owner);
    if (s.faith > 0 && !this.god.awake(owner)) { s.faith *= 0.6; return '−40% FAITH'; }
    if (!s.links.length && !s.shields.length) return null;
    s.links = []; s.shields = [];
    return '−LINKS';
  }

  purgeSummons(x: number, y: number, radius: number, except: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    const near = (p: { x: number; y: number }): boolean => { if (Math.hypot(p.x - x, p.y - y) > radius) return false; n++; report?.(p.x, p.y); return true; };
    for (const o of BOTH) {
      if (o === except) continue;
      const s = this.side(o);
      for (const c of [...s.claws]) if (near(c)) this.dropClaw(o, c);
      s.idols = s.idols.filter((i) => !near(i));
      if (s.rev && near(s.rev)) this.endRev(o);
    }
    return n;
  }

  /** Only the revenant is a creature somebody raised. */
  graftSummons(x: number, y: number, radius: number, caster: Owner, report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    const foe = this.other(caster), theirs = this.side(foe).rev, mine = this.side(caster).rev, within = (r: Rev | null): r is Rev => !!r && Math.hypot(r.x - x, r.y - y) <= radius;
    let n = 0;
    if (within(mine) && (dryRun ? graftStacks(mine) < GRAFT_MAX_STACKS : graftBoost(mine))) { n++; report?.(mine.x, mine.y, false); }
    if (within(theirs) && !mine) { n++; report?.(theirs.x, theirs.y, true); if (!dryRun) { const { x: rx, y: ry, left } = theirs; this.endRev(foe, false); this.raiseRev(caster, rx, ry, left); } }
    return n;
  }

  /** Offer runs on the kit's own clock. */
  getBarRatio(abilityId: string): number | null { return abilityId === BIND_ID.offer ? Phaser.Math.Clamp(1 - (this.sides.player.offerAt - this.now) / OFFER_CD_MS, 0, 1) : null; }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(delta: number): void {
    const gg = this.groundGfx!, ag = this.airGfx!, now = this.now, t = this.t, top = this.api.bounds.top - 2;
    gg.clear(); ag.clear();
    for (const o of BOTH) this.god.draw(o, gg, ag, this.col(o), t);
    for (const o of BOTH) {
      const s = this.side(o), col = this.col(o), f = this.fighter(o);
      if (!f) continue;
      const offering = o === 'player' && this.hasOffer(o) ? this.offering(o) : [], near = this.idolNear(o);
      for (const c of s.corpses) drawCorpse(gg, col, c.x, c.y, Number.isFinite(c.until) ? Phaser.Math.Clamp(1 - (c.until - now) / 1200, 0, 1) : 0, t, c.seed, offering.includes(c));
      for (const i of s.idols) drawBindIdol(gg, col, i.x, i.y, t, { rise: Math.min(1, (now - i.born) / 450), near: near === i && this.untied(o).length > 0, tied: s.links.some((l) => l.idol === i.id) || s.flogs.some((k) => k.idol === i.id) || s.final?.idol === i.id });
      for (const l of this.linesOf(o)) {
        if (l.look !== 'claw') { drawBond(ag, col, l.look, l.a, { x: l.b.x, y: l.b.y + (l.on ? 4 : 0) }, t, l.bind.hot); if (l.on) shackle(ag, col, l.on.x, l.on.y, this.bodyR(l.on) * 0.95, 0.9, t); }
      }
      for (const c of s.claws) {
        const held = c.trap?.f ?? (s.grip?.claw === c ? f : null);
        drawClaw(ag, col, c.x, c.y, top, t, { drop: Math.min(1, (now - c.born) / CLAW_ARM_MS), grip: held ? 1 : 0, whisp: c.whisp, hot: c.hot, fade: c.left < 900 && !held ? 0.45 + 0.35 * Math.sin(now / 60) : 1 });
        if (c.trap) shackle(ag, col, c.trap.f.x, c.trap.f.y, this.bodyR(c.trap.f), 1, t);
      }
      for (const so of s.souls) {
        const linked = this.isTied(o, so.id), hurt = now - so.hurtAt < 180 ? 1 : 0, shake = hurt ? Math.sin(now / 12) * 3 : 0;
        lostSoul(ag, col, so.x + shake, so.y, linked ? 1 : 0.85, { t, seed: so.seed, ang: so.heading, essence: 0.45 + 0.55 * so.hp / SOUL_HP, bound: linked });
        drawSoulBar(ag, col, so.x, so.y - 23, so.hp / SOUL_HP, linked, hurt);
      }
      if (now < s.weaveUntil) for (let i = 0; i < s.whisps; i++) {
        const p = t * 3.4 + i / Math.max(1, s.whisps) * TAU;
        lostSoul(ag, col, f.x + Math.cos(p) * WEAVE_R, f.y + Math.sin(p) * WEAVE_R * 0.8, 0.9, { t, seed: i * 7, ang: p + Math.PI / 2, scale: 0.62 });
      }
      if (s.rev) {
        const r = s.rev;
        if (r.state !== 'stalk') drawBond(ag, col, 'final', { x: r.x - Math.cos(r.ang) * 46, y: r.y - Math.sin(r.ang) * 46 }, r, t, false);
        revenant(ag, col, r.x, r.y, Math.min(1, r.left / 500 + 0.3), { t, seed: r.seed, ang: r.ang, charge: r.state === 'stalk' ? 0 : 1, fury: now < r.hurtUntil ? 0 : 0.7, scale: 1.5 });
        if (now < r.hurtUntil) { ag.lineStyle(2, col(BND.soul), 0.7); ag.strokeCircle(r.x, r.y, 24); }
      }
      if (s.swing) { const u = (now - s.swing.at) / FLOG_SWING_MS; if (u >= 1) s.swing = null; else drawFlogSwing(ag, col, f.x, f.y, s.swing.ang, FLOG_REACH, u, this.up(o, 'f')); }
    }
    for (const d of this.daggers) chainDagger(ag, this.col(d.owner), d.x, d.y, d.ang, d.stuckUntil ? 0.92 : 1, { t, seed: d.seed, stuck: d.stuckUntil ? Phaser.Math.Clamp(1 - (d.nextSprayAt - now) / SPRAY_MS, 0, 1) : 0 });
    for (const fr of this.frags) {
      const col = this.col(fr.owner);
      if (fr.red) { ag.lineStyle(7, col(RITE.blood), 0.35); ag.lineBetween(fr.x - Math.cos(fr.ang) * 18, fr.y - Math.sin(fr.ang) * 18, fr.x, fr.y); soulCore(ag, col, fr.x, fr.y, 4, 1, t, RITE.bloodLit); } else chainShard(ag, col, fr.x, fr.y, fr.ang, 0.95);
    }
    for (const m of this.slams) drawCorpseSlam(ag, this.col(m.owner), { x: m.x0, y: m.y0 }, this.fighter(m.owner), m, Math.min(1, (now - m.start) / SLAM_MS), t, m.seed);
    // Where the jump would go.
    const g = this.sides.player.grip;
    if (g) { const s = this.sides.player, a = Math.atan2(s.aimY - g.claw.y, s.aimX - g.claw.x); chainRun(ag, this.pcol, g.claw.x + Math.cos(a) * 30, g.claw.y + Math.sin(a) * 30, g.claw.x + Math.cos(a) * 105, g.claw.y + Math.sin(a) * 105, 0.55, 1, t, 3); }
    this.drawHud();
    for (const o of BOTH) {
      const av = this.avatars[o], f = this.fighter(o), s = this.side(o);
      if (!av) continue;
      if (!this.isBind(o) || !this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const foe = o === 'npc' ? this.nearest('npc', f.x, f.y) : null;
      av.setFacing(foe ? Math.atan2(foe.y - f.y, foe.x - f.x) : Math.atan2(s.aimY - f.y, s.aimX - f.x));
      av.setStrain(s.final ? 1 : Math.max(0, s.strength) * 0.45);
      av.setChannelling(this.god.awake(o) || now < s.weaveUntil);
      av.setMastered(this.mastered(o));
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  private curseLine(owner: Owner): string {
    const s = this.side(owner), c = CURSES[s.curse!], pct = Math.round(Math.abs(CURSE_MAX * s.strength) * 100);
    return pct === 0 ? `${c.emoji} UNBOUND` : s.strength > 0 ? `${c.emoji} BOUND · ${c.name.toUpperCase()} · ${pct}% ${c.what}` : `✨ ${c.blessed.toUpperCase()} · ${pct}% ${c.good}`;
  }

  private drawHud(): void {
    const g = this.hudGfx!, { scene } = this.api, cx = scene.scale.width / 2;
    g.clear();
    let y = 48;
    for (const o of BOTH) {
      const s = this.side(o), on = this.isBind(o) && !!s.curse, mine = o === 'player';
      if (!on) { this.hudText[o]?.setVisible(false); continue; }
      const txt = this.hudText[o] ??= scene.add.text(cx, 0, '', { fontFamily: FONT_DISPLAY, fontSize: mine ? '12px' : '10px', stroke: '#080415', strokeThickness: 3 }).setOrigin(0.5).setScrollFactor(0).setDepth(30);
      txt.setVisible(true).setPosition(cx + (mine ? 8 : 5), y - 2).setText(`${mine ? '' : 'FOE · '}${this.curseLine(o)}`).setColor(s.strength > 0.02 ? '#d8d2e4' : '#ffe49b');
      boundPlaque(g, this.col(o), cx, y, txt.width + 64, mine ? 28 : 22, Math.abs(s.strength), s.strength <= 0.02 ? 1 : 0, this.t);
      y += mine ? 24 : 20;
      if (this.mastered(o)) { drawFaithBar(g, this.col(o), cx, y, mine ? 300 : 180, s.faith, this.god.awake(o) ? Math.max(0.02, this.god.left(o)) : 0, this.t); y += 28; } else y += 6;
    }
  }

  private showStatus(): void {
    const s = this.sides.player, n = this.sides.npc, me = this.api.player, now = this.now, mine = this.isBind('player');
    const set = (id: string, on: boolean, name: string, emoji: string, color: number, description: string, until?: number): void => this.api.setStatusIndicator(`bind-${id}`, on ? { name, emoji, color, description, until } : null);
    const good = s.strength < 0, c = s.curse ? CURSES[s.curse] : null;
    set('curse', mine && !!c && Math.abs(s.strength) > 0.02, c ? (good ? c.blessed : `Bound: ${c.name}`) : '', c?.emoji ?? '', good ? BND.goldLit : BND.rune, c ? `${Math.round(Math.abs(CURSE_MAX * s.strength) * 100)}% ${good ? c.good : c.what}.` : '');
    set('link', mine && s.links.length > 0, 'Soul Link', '👻', BND.soul, `Hits are cut and split between you and ${s.links.length === 1 ? 'the soul' : `${s.links.length} souls`}, and you heal as they fade.`);
    set('weave', now < s.weaveUntil, 'Soulweaver', '🌀', BND.soul, `35% faster. ${s.whisps} whisps left to stop shots.`, s.weaveUntil);
    set('final', !!s.final, 'Final Bind', '🩸', RITE.bloodLit, 'Every hit you take goes to the enemy instead.', now + (s.final?.left ?? 0));
    set('rev', !!s.rev, 'Wrathful Revenant', '😡', BND.rune, 'It fights for you. Whatever hits it hits you.', now + (s.rev?.left ?? 0));
    const k = n.flogs.find((x) => x.f === me), tr = n.claws.find((x) => x.trap?.f === me);
    set('flogged', !!k, k?.taut ? 'On a Taut Chain' : 'Positional Bind', '⛓️', BND.chainLit, k?.taut ? 'You swing wherever they pull you. Walls hurt.' : 'You move when they move, and you carry their curse.', now + (k?.left ?? 0));
    set('trapped', !!tr, 'Chain Claw', '🪝', BND.chainLit, `Caught: you can barely move.${tr?.whisp ? ' The whisps bite, and everything hurts 25% more.' : ''}`, now + (tr?.trap?.left ?? 0));
    set('marked', n.final?.f === me, 'Final Bind', '🩸', RITE.bloodLit, 'Whatever you do to them happens to you.', now + (n.final?.left ?? 0));
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Corpse → slam: a corpse in reach while the target is where it would land (`slamFor`).
  //   Link → second link: with E+ the soul on it goes to another, as a shield, while it has a spare soul.
  //   Claw → E or a walk into it → jump at the target for the flog, or away when hurt. A soul dying on it: weave.
  //   Flog → taut (F+), then walk so they swing into the nearest wall; flogged into its own claw when one is near.
  //   Final Bind before a brawl, or on a soul (Q+) while healthy. Binds on it + an idol near → tie them, then make more.
  //   Corpses round it → Offer.

  private slamFor(t: Fighter): Corpse | null {
    const f = this.api.npc, d = this.dist(t, f);
    return this.up('npc', 'click') && d <= SLAM_OUT + SLAM_R * 0.8 && d >= SLAM_OUT - SLAM_R * 0.8 ? this.side('npc').corpses.find((c) => this.dist(c, f) <= SLAM_REACH) ?? null : null;
  }

  bot(b: KitBot): string | null {
    const s = this.sides.npc, me = b.self, t = b.target, cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null), bd = this.api.bounds;
    s.aimX = b.aimX; s.aimY = b.aimY;
    // On a claw: at them to use the flog, away from them to live.
    if (s.grip) { if (this.now - s.grip.since > 180) { const flee = b.hpRatio < 0.3 && b.dist < 220; this.launch('npc', flee ? me.x * 2 - t.x : t.x, flee ? me.y * 2 - t.y : t.y); } return null; }
    if (s.fly || s.launch) return null;
    const flog = s.flogs.find((k) => k.f === t), trapped = s.claws.find((c) => c.trap?.f === t), mine = s.links.find((l) => !l.idol), ready = (id: string): boolean => me.getCooldownRatio(id) >= 1;
    if (!b.skipSpecials) {
      if (this.hasOffer('npc') && (this.offering('npc').length >= 3 || (this.offering('npc').length >= 1 && b.dist < OFFER_R - 20) || (s.faith > 0.75 && this.offering('npc').length > 0))) this.offer('npc');
      const c = this.slamFor(t);
      if (c) this.trySlam('npc', c.x, c.y, t);
      if (flog && !flog.taut && !flog.idol) this.pullTaut('npc');
      // The binds go on the idol once there is more than one, or a link to leave behind before the next.
      if (this.untied('npc').length >= (s.idols.some((i) => s.links.some((l) => l.idol === i.id)) ? 1 : 2) && this.tieToIdol('npc')) return null;
      // Souls already dying on a claw are left to it.
      const spare = s.souls.filter((so) => !so.claw && !this.isTied('npc', so.id)).sort((x, y) => this.dist(x, me) - this.dist(y, me));
      if (ready(BIND_ID.final) && !s.final && !s.rev) {
        const wrath = this.up('npc', 'q') && spare.length > 0 && b.hpRatio > 0.6;
        const id = wrath ? cast(BIND_ID.final, spare[0].x, spare[0].y) : b.dist < 420 && (b.hpRatio < 0.75 || !!flog) ? cast(BIND_ID.final, t.x, t.y) : null;
        if (id) return id;
      }
      if (ready(BIND_ID.flog) && !flog && b.dist < FLOG_REACH - 10) { const id = cast(BIND_ID.flog, b.aimX, b.aimY); if (id) return id; }
      if (ready(BIND_ID.link)) {
        const claw = s.claws.find((k) => !k.trap && this.dist(k, me) > 60), wantClaw = claw && ((b.hpRatio < 0.35 && this.dist(claw, t) > b.dist) || (claw.whisp && this.now >= s.weaveUntil) || (ready(BIND_ID.flog) && b.dist > 190 && this.dist(claw, t) < b.dist));
        if (wantClaw) { const id = cast(BIND_ID.link, claw.x, claw.y); if (id) return id; }
        const shield = this.up('npc', 'e') && !!mine && s.shields.length < SHIELD_MAX && spare.length > 0;
        if ((!mine || shield) && spare.length) { const id = cast(BIND_ID.link, spare[0].x, spare[0].y); if (id) return id; }
      }
      if (ready(BIND_ID.claw) && !trapped && b.dist < 460) {
        // Whisp Heart wants souls on it; otherwise just ahead of wherever they are going.
        const v = (t.body as Phaser.Physics.Arcade.Body | null)?.velocity, heart = this.up('npc', 'r') && !s.claws.length ? spare.find((so) => this.dist(so, t) > 170) : undefined, lead = 0.35 * (1 - this.api.npcSlack);
        const id = heart ? cast(BIND_ID.claw, heart.x, heart.y) : cast(BIND_ID.claw, b.aimX + (v?.x ?? 0) * lead, b.aimY + (v?.y ?? 0) * lead);
        if (id) return id;
      }
    }
    // Daggers about to pass someone, or a wall full of them behind somebody.
    if (this.now - s.popAt > 1200) {
      const out = this.daggers.filter((d) => d.owner === 'npc');
      if (out.some((d) => !d.stuckUntil && this.dist(d, t) < 70) || out.filter((d) => d.stuckUntil && this.dist(d, t) < 240).length >= 2) this.detonate('npc');
    }
    const idol = this.mastered('npc') && this.untied('npc').length ? s.idols.find((i) => this.dist(i, me) < 240) : undefined, pull = flog && !flog.idol;
    if (pull) {
      // Drag them at whatever is nearest: one of its claws, else a wall. Taut, that means running past them.
      const claw = s.claws.find((c) => !c.trap && this.dist(c, t) < 220), wx = t.x < bd.centerX ? bd.left : bd.right, wy = t.y < bd.centerY ? bd.top : bd.bottom, side = Math.abs(wx - t.x) < Math.abs(wy - t.y);
      const gx = claw?.x ?? (side ? wx : t.x), gy = claw?.y ?? (side ? t.y : wy), a = Math.atan2(gy - t.y, gx - t.x) + (flog.taut ? 0.5 : 0);
      const p = this.clamp(me.x + Math.cos(a) * 160, me.y + Math.sin(a) * 160, 40);
      b.moveToward(p.x, p.y, 6);
    } else if (idol && b.hpRatio > 0.25) b.moveToward(idol.x, idol.y, 40);
    else if (ready(BIND_ID.flog) && b.hpRatio > 0.3 && b.dist > 140) b.moveToward(t.x, t.y, 130);
    return b.dist < 620 ? cast(BIND_ID.daggers, b.aimX, b.aimY) : null;
  }
}
