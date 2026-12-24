import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import { GRAFT_HP_MULT, GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { FONT_UI } from '../../ui/Theme';
import {
  DB, DebtAvatar, DebtColorFn,
  drawBoltWidget, drawBoom, drawBullet, drawCasing, drawClaw, drawDebtTab, drawHelicopter, drawHitman,
  drawMuzzleFlash, drawPellet, drawRifle, drawTank, drawUnitHp, hitmanMuzzle, rifleMuzzle, HITMAN_BODY_R,
} from './DebtVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const DEBT_ELEMENT_ID = 'debt';
export const DEBT_ID = {
  bolt: 'debt-bolt',
  cycle: 'debt-cycle',
  shark: 'debt-shark',
  hessians: 'debt-hessians',
  taxes: 'debt-taxes',
};

// ── Terminal Taxes (passive) ──────────────────────────────────────────────────
/** The debt that fills a tab; it keeps counting past it. */
const TAB_FULL = 150;
/** Online: the owner's sim sends its debt figure at most this often. */
const DEBT_RELAY_MS = 120;

// ── Bolt Action (Click) ───────────────────────────────────────────────────────
const BULLET_SPEED = 820;
const BULLET_DMG = 18;
const BULLET_LIFE_MS = 1400;
/** Screen pixels of drag that take the bolt from closed to fully back. */
const BOLT_TRAVEL = 70;
/** The bot (and an online opponent's drawn rifle) works its bolt this long. */
const BOT_BOLT_MS = [950, 820, 700, 580, 470];
const GHOST_BOLT_MS = 600;

// ── Cycle of Debt (E) ─────────────────────────────────────────────────────────
const BRACE_MS = 1500;
/** Half-angle of the guarded front. */
const BRACE_HALF = 1.35;
const BRACE_REACH = 30;
const RET_PELLETS = 7;
const RET_DMG = 5;
const RET_SPREAD = 0.42;
const RET_SPEED = 760;
const RET_LIFE_MS = 340;
const RET_GAP_MS = 300;
const RET_DEBT_MULT = 1.15;

// ── Loan Shark (R) ────────────────────────────────────────────────────────────
const CLAW_SPEED = 950;
const CLAW_RANGE = 430;
const CLAW_BACK_SPEED = 1300;
const RIDE_SPEED = 1150;
const RIDE_MAX_MS = 800;
const KICK_BASE = 8;
const KICK_PER_DEBT = 0.4;
const KICK_MAX = 60;
const KICK_VICTIM_DIST = 170;
const KICK_SELF_DIST = 150;
const KICK_MS = 300;

// ── Hessians (F) ──────────────────────────────────────────────────────────────
const TIER2_DEBT = 60;
const TIER3_DEBT = 150;
const TIER1_COST = 20;
const HITMAN_COUNT = 3;
const HITMAN_HP = 25;
const HITMAN_MS = 7000;
const HITMAN_GAP_MS = 380;
const HITMAN_SPREAD = 0.32;
const HITMAN_DMG = 4;
const HITMAN_R = 15;
/** A hanging hitman's centre sits this far in from the border he grips. */
const HITMAN_HANG = 26;
const HELI_HP = 75;
const HELI_MS = 8000;
const HELI_GAP_MS = 190;
const HELI_SPREAD = 0.07;
const HELI_DMG = 6;
const HELI_R = 36;
const TANK_HP = 500;
const TANK_SPEED = 85;
const TANK_L = 58;
const TANK_W = 26;
const TANK_MG_GAP_MS = 150;
const TANK_MG_DMG = 4;
const TANK_MG_SPREAD = 0.12;
const TANK_SHELL_GAP_MS = 2400;
const TANK_SHELL_DMG = 24;
const TANK_SHELL_SPLASH = 55;
const TANK_RUN_DMG = 40;
const TANK_RUN_GAP_MS = 900;

// ── Death and Taxes (Q) ───────────────────────────────────────────────────────
const SPIN_MS = 450;
const Q_SPEED_MULT = 1 / 3;
const Q_PELLETS = 5;

// Focuses
/** Usurer: the tab grows by itself. */
const USURER_PER_S = 4;
const USURER_CAP = 200;
const USURER_MARKUP = 1.3;
const USURER_BULLET = 12;
/** Repeater: three rounds to a bolt. */
const REPEATER_ROUNDS = 3;
const REPEATER_SPEED = 1.3;
const REPEATER_BULLET = 13;
const REPEATER_KICK_MAX = 35;
/** Repo Man: the claw feeds him. */
const REPO_RANGE = 600;
const REPO_KICK_MIN = 16;
const REPO_HEAL = 0.5;
const REPO_BRACE_MS = 1000;

type ShotKind = 'bullet' | 'pellet' | 'smg' | 'heli' | 'mg' | 'shell';
interface Shot {
  owner: Owner;
  kind: ShotKind;
  x: number; y: number; vx: number; vy: number;
  dmg: number;
  dieAt: number;
  splash: number;
}

// `maxHp` is set only once a unit is grafted (Splice); otherwise the HP constants stand.
interface Hitman { x: number; y: number; hx: number; hy: number; hp: number; maxHp?: number; nextAt: number; flashAt: number; ang: number; dead: boolean }
interface Heli { x: number; y: number; dir: number; hp: number; maxHp?: number; nextAt: number; flashAt: number; ang: number; crashAt: number; endAt: number }
interface Tank { x: number; y: number; dir: number; hp: number; maxHp?: number; mgAt: number; shellAt: number; mgFlashAt: number; shellFlashAt: number; ang: number; runAt: Map<Fighter, number> }
interface Squad { hitmen: Hitman[]; until: number }

interface Claw {
  x: number; y: number; vx: number; vy: number;
  phase: 'out' | 'back' | 'hooked';
  victim: Fighter | null;
  travelled: number;
}

interface Knock { f: Fighter; vx: number; vy: number; until: number }
interface Boom { x: number; y: number; r: number; born: number; seed: number }
interface Casing { x: number; y: number; vx: number; vy: number; spin: number; born: number }

interface Side {
  debt: Map<Fighter, number>;
  /** When each debtor's tab last moved — it pops. */
  debtPopAt: Map<Fighter, number>;
  prevHp: number;
  loaded: boolean;
  /** Rounds fired since the bolt was last worked (Repeater holds more than one). */
  spent: number;
  /** 0 closed … 1 racked fully back. */
  bolt: number;
  boltOpen: boolean;
  /** Auto-worked bolt (bot / online opponent): starts and finishes at these times (0 = none). */
  boltAutoStart: number;
  boltAutoEnd: number;
  flashAt: number;
  shotgunFlashAt: number;
  braceUntil: number;
  retAt: number;
  taxed: boolean;
  claw: Claw | null;
  /** Loan Shark: being reeled in to the victim until the kick. */
  rideVictim: Fighter | null;
  rideAt: number;
  kickAt: number;
  q: boolean;
  qDebt: number;
  spinUntil: number;
  squad: Squad | null;
  heli: Heli | null;
  tank: Tank | null;
  sentDebt: number;
  sentAt: number;
}

const makeSide = (): Side => ({
  debt: new Map(), debtPopAt: new Map(), prevHp: -1,
  loaded: true, spent: 0, bolt: 0, boltOpen: false, boltAutoStart: 0, boltAutoEnd: 0, flashAt: 0, shotgunFlashAt: 0,
  braceUntil: 0, retAt: 0, taxed: false,
  claw: null, rideVictim: null, rideAt: 0, kickAt: 0,
  q: false, qDebt: 0, spinUntil: 0,
  squad: null, heli: null, tank: null,
  sentDebt: -1, sentAt: 0,
});

/**
 * Debt — a ruthless bounty hunter who will get his money back. See `src/elements/debt.ts`.
 *
 * - **Terminal Taxes** — whoever hurts him runs up a tab (debt) equal to the damage.
 * - **Bolt Action** — one rifle round, then the bolt must be worked by hand: hold the mouse and
 *   drag the handle back, then forward. No cooldown but that.
 * - **Cycle of Debt** — the rifle braced across the front for 1.5s. A hit from the front is
 *   blocked and answered with the shotgun tube; the first answer adds 15% to their tab.
 * - **Loan Shark** — a claw on a cable; on a hit he reels himself in and kickflips off them.
 *   The kick scales with their debt and pays it down.
 * - **Hessians** — help, bought with debt: hitmen (any debt), a helicopter (60) or a tank (150).
 * - **Death and Taxes** — shrouded, one-handed, rifle and shotgun at once, a spin to reload, a
 *   third of the speed. His damage pays their debt down point for point; theirs does nothing to
 *   him but pay it down too. It ends when nobody owes anything; nobody debt-free can be hurt.
 *
 * All shots are kit-owned; only the owner's sim deals damage, moves debt, hurts Hessians and
 * decides what happens. Online the casts replay; `dbt-d:<n>` (the tab), `dbt-f:<tier>`,
 * `dbt-hk` (claw caught), `dbt-kick:<dx>:<dy>`, `dbt-rt:<ang>` (retaliation, drawn),
 * `dbt-blk` (the other sim saw a shot stop on our brace), `dbt-ux:<unit>:<i>` and `dbt-qx`
 * are relayed. Invasion: `api.enemies`.
 */
export class DebtKit implements KitModule {
  readonly id = DEBT_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: DebtColorFn;
  private readonly ncol: DebtColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private skyGfx: Phaser.GameObjects.Graphics | null = null;
  private tabTexts = new Map<Fighter, Phaser.GameObjects.Text>();

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private shots: Shot[] = [];
  private knocks: Knock[] = [];
  private booms: Boom[] = [];
  private casings: Casing[] = [];
  /** The damage absorbers we stood up (and what they replaced). */
  private absorbers = new Map<Fighter, ((amount: number) => boolean) | null>();
  private t = 0;

  // Input.
  private leftWasDown = false;
  private clickLatched = false;
  private grab: { x: number; dir: number; from: number } | null = null;

  constructor(api: KitArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): DebtColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private focus(owner: Owner, name: 'usurer' | 'repeater' | 'repoman'): boolean {
    return this.api.hasFocus(owner, `debt-${name}`);
  }
  private rounds(owner: Owner): number { return this.focus(owner, 'repeater') ? REPEATER_ROUNDS : 1; }
  private bulletDmg(owner: Owner): number {
    return this.focus(owner, 'repeater') ? REPEATER_BULLET : this.focus(owner, 'usurer') ? USURER_BULLET : BULLET_DMG;
  }
  private clawRange(owner: Owner): number { return this.focus(owner, 'repoman') ? REPO_RANGE : CLAW_RANGE; }
  private braceMs(owner: Owner): number { return this.focus(owner, 'repoman') ? REPO_BRACE_MS : BRACE_MS; }

  private isDebt(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === DEBT_ELEMENT_ID : this.api.npcElementId === DEBT_ELEMENT_ID;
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

  private nearestTarget(owner: Owner, x?: number, y?: number): Fighter | null {
    const f = this.fighter(owner);
    const px = x ?? f.x;
    const py = y ?? f.y;
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - px, t.y - py);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof DebtAvatar) av.flare = 1;
  }

  /** Where `owner` is aiming: the cursor for the local player, the nearest enemy otherwise. */
  aimPoint(owner: Owner): { x: number; y: number } {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return { x: p.worldX, y: p.worldY };
    }
    const t = this.nearestTarget(owner);
    return t ? { x: t.x, y: t.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    const p = this.aimPoint(owner);
    return Math.atan2(p.y - f.y, p.x - f.x);
  }

  /** The rifle's grip: the right hand, or a step out along the aim. */
  private gripSpot(owner: Owner): { x: number; y: number } {
    const av = this.avatar(owner);
    if (av) {
      const h = av.handPos(1);
      if (Number.isFinite(h.x) && (h.x !== 0 || h.y !== 0)) return { x: h.x, y: h.y };
    }
    const f = this.fighter(owner);
    const a = this.aimOf(owner);
    return { x: f.x + Math.cos(a) * 16, y: f.y + Math.sin(a) * 16 + 3 };
  }

  private outOfBounds(x: number, y: number, pad: number): boolean {
    const b = this.api.bounds;
    return x < b.left - pad || x > b.right + pad || y < b.top - pad || y > b.bottom + pad;
  }

  private clampToArena(x: number, y: number, pad = 24): { x: number; y: number } {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  /** Distance from (px, py) to the segment a→b. */
  private segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const ex = bx - ax;
    const ey = by - ay;
    const len2 = ex * ex + ey * ey;
    const u = len2 > 0 ? Phaser.Math.Clamp(((px - ax) * ex + (py - ay) * ey) / len2, 0, 1) : 0;
    return Math.hypot(px - (ax + ex * u), py - (ay + ey * u));
  }

  /** Hold a body still while the kit moves it (an online replica is moved by its own machine). */
  private hold(f: Fighter, ms: number): void {
    if (f.netGhost) return;
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
  }

  private place(f: Fighter, x: number, y: number): void {
    if (f.netGhost) return;
    const p = this.clampToArena(x, y);
    f.setPosition(p.x, p.y);
  }

  // ── Debt ───────────────────────────────────────────────────────────────────

  /** What `f` owes `owner`. */
  debtOf(owner: Owner, f: Fighter | null | undefined): number {
    if (!f) return 0;
    return this.side(owner).debt.get(f) ?? 0;
  }

  totalDebt(owner: Owner): number {
    let n = 0;
    for (const [f, d] of this.side(owner).debt) if (this.alive(f)) n += d;
    return n;
  }

  /** The debtor who owes `owner` the most. */
  private topDebtor(owner: Owner): Fighter | null {
    let best: Fighter | null = null;
    let bd = 0;
    for (const t of this.targetsOf(owner)) {
      const d = this.debtOf(owner, t);
      if (d > bd) { bd = d; best = t; }
    }
    return best;
  }

  /** Move a tab (only on the sim that decides it). */
  private addDebt(owner: Owner, f: Fighter | null | undefined, n: number): void {
    if (!f || !this.simulates(owner) || n === 0) return;
    const s = this.side(owner);
    const next = Math.max(0, (s.debt.get(f) ?? 0) + n);
    if (next <= 0) s.debt.delete(f); else s.debt.set(f, next);
    s.debtPopAt.set(f, this.now);
  }

  /**
   * Every Debt hit goes through here — and only on the sim that decides it. Under Death and
   * Taxes a debtor can only be hurt as far as they owe, and what lands pays it down; `spend`
   * pays it down outside it too (Loan Shark). Returns what actually landed.
   */
  private hurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number, spend = false): number {
    if (!this.simulates(owner) || !this.alive(t) || dmg <= 0) return 0;
    const s = this.side(owner);
    let d = dmg;
    if (s.q) {
      const owed = this.debtOf(owner, t);
      if (owed <= 0) return 0;
      d = Math.min(d, Math.ceil(owed));
    }
    const f = this.fighter(owner);
    t.lastIncomingDamage = 0;
    t.takeDamage(Math.max(1, Math.round(d)), { source: f, sourceX: x, sourceY: y });
    const dealt = Math.max(0, t.lastIncomingDamage);
    if (dealt > 0 && (s.q || spend)) this.addDebt(owner, t, -dealt);
    return dealt;
  }

  /** Terminal Taxes: health the hunter lost since last frame goes on the attacker's tab. */
  private tickPassive(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.isDebt(owner) || !this.alive(f)) { s.prevHp = -1; return; }
    if (this.simulates(owner) && s.prevHp >= 0 && f.hp < s.prevHp - 0.01) {
      this.addDebt(owner, this.nearestTarget(owner), (s.prevHp - f.hp) * (this.focus(owner, 'usurer') ? USURER_MARKUP : 1));
    }
    // Usurer: interest, frozen while Death and Taxes collects.
    if (this.simulates(owner) && !s.q && this.focus(owner, 'usurer')) {
      for (const [d, owed] of s.debt) if (owed < USURER_CAP && this.alive(d)) s.debt.set(d, Math.min(USURER_CAP, owed + USURER_PER_S * dt));
    }
    s.prevHp = f.hp;
  }

  /** Online: the owner's sim keeps the other machine's copy of the tab current. */
  private relayDebt(): void {
    if (!this.api.isOnline || this.api.isInvasion) return;
    const s = this.sides.player;
    if (!this.isDebt('player')) return;
    const n = Math.round(this.debtOf('player', this.api.npc));
    if (n === s.sentDebt || this.now - s.sentAt < DEBT_RELAY_MS) return;
    s.sentDebt = n;
    s.sentAt = this.now;
    this.api.broadcast(`dbt-d:${n}`);
  }

  // ── Shots ──────────────────────────────────────────────────────────────────

  private fire(owner: Owner, kind: ShotKind, x: number, y: number, ang: number, speed: number, dmg: number, life: number, splash = 0): void {
    this.shots.push({
      owner, kind, x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, dmg, dieAt: this.now + life, splash,
    });
  }

  private updateShots(dt: number): void {
    const now = this.now;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const sh = this.shots[i];
      const px = sh.x;
      const py = sh.y;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      let gone = now >= sh.dieAt || this.outOfBounds(sh.x, sh.y, 30);
      if (!gone) {
        for (const t of this.targetsOf(sh.owner)) {
          if (this.segDist(t.x, t.y, px, py, sh.x, sh.y) > this.bodyR(t) + (sh.kind === 'shell' ? 6 : 3)) continue;
          if (sh.splash > 0) this.blast(sh.owner, sh.x, sh.y, sh.splash, sh.dmg);
          else {
            this.hurt(sh.owner, t, sh.dmg, sh.x, sh.y);
            this.sfx(sh.owner, sh.kind === 'bullet' ? 'hit-heavy' : 'hit-light', t.x, 1.3, sh.kind === 'bullet' ? 0.45 : 0.18);
          }
          gone = true;
          break;
        }
      }
      if (gone && sh.splash > 0 && now >= sh.dieAt) this.blast(sh.owner, sh.x, sh.y, sh.splash, sh.dmg);
      if (gone) this.shots.splice(i, 1);
    }
  }

  private blast(owner: Owner, x: number, y: number, r: number, dmg: number): void {
    r = splashOf(this.fighter(owner), r);
    this.booms.push({ x, y, r, born: this.now, seed: Math.random() * 6 });
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) <= r + this.bodyR(t) * 0.5) this.hurt(owner, t, dmg, x, y);
    }
    this.sfx(owner, 'explosion-medium', x, 1.1, 0.5);
    this.api.scene.cameras.main.shake(90, 0.0035);
  }

  // ── Click: Bolt Action ─────────────────────────────────────────────────────

  canFire(owner: Owner): boolean {
    const s = this.side(owner);
    if (s.braceUntil > this.now || s.rideVictim || s.kickAt > this.now) return false;
    return s.q ? s.spinUntil <= this.now : s.loaded;
  }

  doBolt(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const sim = this.simulates(owner);
    if (sim && !this.canFire(owner)) return;
    const g = this.gripSpot(owner);
    const ang = Math.atan2(ty - g.y, tx - g.x);
    const m = rifleMuzzle(g.x, g.y, ang, 1);
    this.fire(owner, 'bullet', m.x, m.y, ang, BULLET_SPEED * (this.focus(owner, 'repeater') ? REPEATER_SPEED : 1), this.bulletDmg(owner), BULLET_LIFE_MS);
    s.flashAt = this.now;
    this.flare(owner);
    this.avatar(owner)?.play('punch', ang, 200);
    this.sfx(owner, 'air-snipe', m.x, 0.85, 0.5);
    this.sfx(owner, 'musket', m.x, 1.1, 0.35);
    if (s.q) {
      // Death and Taxes: the shotgun tube goes off with it, then the rifle spins round.
      this.shotgun(owner, m.sx, m.sy, ang, Q_PELLETS, RET_DMG, RET_SPREAD * 0.8);
      s.spinUntil = this.now + SPIN_MS;
      return;
    }
    if (++s.spent < this.rounds(owner)) return;
    s.spent = 0;
    s.loaded = false;
    s.boltOpen = false;
    s.bolt = 0;
    if (owner === 'player' && sim) return; // worked by hand
    const ms = sim ? BOT_BOLT_MS[Phaser.Math.Clamp(Math.round(this.api.npcLevel), 0, BOT_BOLT_MS.length - 1)] : GHOST_BOLT_MS;
    s.boltAutoStart = this.now + 120;
    s.boltAutoEnd = this.now + 120 + ms;
  }

  private shotgun(owner: Owner, x: number, y: number, ang: number, n: number, dmg: number, spread: number): void {
    for (let i = 0; i < n; i++) {
      const a = ang + (i / (n - 1) - 0.5) * 2 * spread + (Math.random() - 0.5) * 0.06;
      this.fire(owner, 'pellet', x, y, a, RET_SPEED + Math.random() * 80, dmg, RET_LIFE_MS);
    }
    this.side(owner).shotgunFlashAt = this.now;
    this.sfx(owner, 'shotgun', x, 1.05, 0.5);
  }

  private ejectCasing(owner: Owner): void {
    const g = this.gripSpot(owner);
    const a = this.aimOf(owner);
    const side = Math.cos(a) >= 0 ? -1 : 1;
    this.casings.push({
      x: g.x, y: g.y - 3, vx: side * (60 + Math.random() * 40), vy: -120 - Math.random() * 40, spin: Math.random() * 6, born: this.now,
    });
  }

  /** The auto-worked bolt (bot, or an online opponent's rifle drawn here). */
  private updateAutoBolt(owner: Owner): void {
    const s = this.side(owner);
    if (s.boltAutoEnd <= 0) return;
    const now = this.now;
    if (now < s.boltAutoStart) return;
    const k = Math.min(1, (now - s.boltAutoStart) / (s.boltAutoEnd - s.boltAutoStart));
    // Back for the first half, forward for the second.
    s.bolt = k < 0.5 ? k * 2 : (1 - k) * 2;
    if (k >= 0.5 && !s.boltOpen) { s.boltOpen = true; this.ejectCasing(owner); this.sfx(owner, 'reload', this.fighter(owner).x, 1.5, 0.3); }
    if (k >= 1) {
      s.boltAutoEnd = 0;
      s.boltOpen = false;
      s.bolt = 0;
      s.loaded = true;
      this.sfx(owner, 'clang', this.fighter(owner).x, 1.9, 0.2);
    }
  }

  // ── E: Cycle of Debt ───────────────────────────────────────────────────────

  bracing(owner: Owner): boolean { return this.side(owner).braceUntil > this.now; }

  doCycle(owner: Owner): void {
    const s = this.side(owner);
    s.braceUntil = this.now + this.braceMs(owner);
    s.taxed = false;
    s.retAt = 0;
    this.avatar(owner)?.play('flex', this.aimOf(owner), 260);
    this.sfx(owner, 'reload', this.fighter(owner).x, 0.8, 0.5);
  }

  /** Is (x, y) within the braced rifle's front? */
  private inFront(owner: Owner, x: number, y: number): boolean {
    const f = this.fighter(owner);
    return Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - f.y, x - f.x) - this.aimOf(owner))) <= BRACE_HALF;
  }

  /** The brace answered a hit: the shotgun tube, and (once a brace) 15% on the attacker's tab. */
  private retaliate(owner: Owner): void {
    const s = this.side(owner);
    if (this.now - s.retAt < RET_GAP_MS) return;
    s.retAt = this.now;
    const f = this.fighter(owner);
    const t = this.nearestTarget(owner);
    const ang = t ? Math.atan2(t.y - f.y, t.x - f.x) : this.aimOf(owner);
    const g = this.gripSpot(owner);
    const m = rifleMuzzle(g.x, g.y, ang, 1);
    this.shotgun(owner, m.sx, m.sy, ang, RET_PELLETS, RET_DMG, RET_SPREAD);
    this.flare(owner);
    if (!s.taxed && t) {
      s.taxed = true;
      this.addDebt(owner, t, this.debtOf(owner, t) * (RET_DEBT_MULT - 1));
    }
    this.relay(owner, `dbt-rt:${Math.round(ang * 100)}`);
  }

  /** KitModule hook, also the per-frame sweep: an enemy shot meeting the braced rifle stops there (both sims). */
  blocksProjectile(p: Projectile): boolean {
    if (!p.active || p.isHeal) return false;
    const holder: Owner = p.isFromPlayer ? 'npc' : 'player';
    if (holder === 'player' && this.api.isInvasion) return false;
    if (!this.isDebt(holder) || !this.bracing(holder)) return false;
    const f = this.fighter(holder);
    if (!this.alive(f)) return false;
    if (Math.hypot(p.x - f.x, p.y - f.y) > this.bodyR(f) + BRACE_REACH) return false;
    if (!this.inFront(holder, p.x, p.y)) return false;
    p.setActive(false).setVisible(false);
    (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
    this.sfx(holder, 'clang', f.x, 1.2, 0.4);
    if (!this.api.isOnline || this.api.isInvasion) this.retaliate(holder);
    // Online the shooter's sim is the one that knows the shot stopped: it tells the owner.
    else if (holder === 'npc') this.api.broadcast('dbt-blk');
    return true;
  }

  // ── R: Loan Shark ──────────────────────────────────────────────────────────

  canShark(owner: Owner): boolean {
    const s = this.side(owner);
    return !s.claw && !s.rideVictim && s.kickAt <= this.now;
  }

  doShark(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const g = this.gripSpot(owner);
    const ang = Math.atan2(ty - g.y, tx - g.x);
    s.claw = { x: g.x, y: g.y, vx: Math.cos(ang) * CLAW_SPEED, vy: Math.sin(ang) * CLAW_SPEED, phase: 'out', victim: null, travelled: 0 };
    this.avatar(owner)?.play('punch', ang, 300);
    this.sfx(owner, 'whoosh', g.x, 1.1, 0.5);
    this.sfx(owner, 'gear-turn', g.x, 1.6, 0.35);
  }

  private hook(owner: Owner, victim: Fighter): void {
    const s = this.side(owner);
    if (!s.claw) return;
    s.claw.phase = 'hooked';
    s.claw.victim = victim;
    s.rideVictim = victim;
    s.rideAt = this.now;
    this.sfx(owner, 'clang', victim.x, 0.9, 0.5);
    this.sfx(owner, 'magnet-pull', victim.x, 1.2, 0.45);
  }

  private updateClaw(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const c = s.claw;
    if (!c) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) { s.claw = null; s.rideVictim = null; return; }
    if (c.phase === 'out') {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.travelled += Math.hypot(c.vx, c.vy) * dt;
      if (this.simulates(owner)) {
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - c.x, t.y - c.y) > this.bodyR(t) + 8) continue;
          this.hook(owner, t);
          this.relay(owner, 'dbt-hk');
          return;
        }
      }
      if (c.travelled >= this.clawRange(owner) || this.outOfBounds(c.x, c.y, 0)) c.phase = 'back';
      return;
    }
    if (c.phase === 'back') {
      const g = this.gripSpot(owner);
      const a = Math.atan2(g.y - c.y, g.x - c.x);
      c.x += Math.cos(a) * CLAW_BACK_SPEED * dt;
      c.y += Math.sin(a) * CLAW_BACK_SPEED * dt;
      if (Math.hypot(g.x - c.x, g.y - c.y) < 18) s.claw = null;
      return;
    }
    // Hooked: the claw rides on the victim while the hunter reels in.
    const v = c.victim;
    if (!this.alive(v)) { s.claw = null; s.rideVictim = null; return; }
    c.x = v.x;
    c.y = v.y;
    if (s.rideVictim) this.updateRide(owner, dt);
    else if (s.kickAt <= this.now) s.claw = null;
  }

  /** Reeling in: the hunter flies to the victim, then kicks off them. */
  private updateRide(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const v = s.rideVictim;
    const f = this.fighter(owner);
    if (!v || !this.alive(v)) { s.rideVictim = null; return; }
    const d = Math.hypot(v.x - f.x, v.y - f.y);
    const reach = this.bodyR(v) + this.bodyR(f) + 6;
    if (this.simulates(owner)) {
      this.hold(f, 120);
      const step = Math.min(RIDE_SPEED * dt, Math.max(0, d - reach));
      const a = Math.atan2(v.y - f.y, v.x - f.x);
      this.place(f, f.x + Math.cos(a) * step, f.y + Math.sin(a) * step);
      if (d <= reach + 2 || this.now - s.rideAt > RIDE_MAX_MS) this.kickflip(owner, v);
    } else if (d <= reach + 8 || this.now - s.rideAt > RIDE_MAX_MS + 200) {
      // Drawn here only: the owner's sim kicks, and its knock arrives as `dbt-kick`.
      s.rideVictim = null;
      s.kickAt = this.now + KICK_MS;
      this.avatar(owner)?.play('dash', this.aimOf(owner), KICK_MS);
    }
  }

  private kickflip(owner: Owner, v: Fighter): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.rideVictim = null;
    s.kickAt = this.now + KICK_MS;
    const repo = this.focus(owner, 'repoman');
    const top = this.focus(owner, 'repeater') ? REPEATER_KICK_MAX : KICK_MAX;
    const dmg = Phaser.Math.Clamp(KICK_BASE + this.debtOf(owner, v) * KICK_PER_DEBT, repo ? REPO_KICK_MIN : 0, top);
    const dealt = this.hurt(owner, v, dmg, f.x, f.y, true);
    if (repo && dealt > 0) f.heal(dealt * REPO_HEAL);
    const a = Math.atan2(v.y - f.y, v.x - f.x);
    this.knock(v, Math.cos(a) * KICK_VICTIM_DIST, Math.sin(a) * KICK_VICTIM_DIST, owner);
    this.knock(f, -Math.cos(a) * KICK_SELF_DIST, -Math.sin(a) * KICK_SELF_DIST, owner);
    this.booms.push({ x: (f.x + v.x) / 2, y: (f.y + v.y) / 2, r: 18, born: this.now, seed: 0 });
    this.avatar(owner)?.play('dash', a, KICK_MS);
    this.flare(owner);
    this.sfx(owner, 'hit-heavy', v.x, 0.9, 0.6);
    this.sfx(owner, 'whoosh', f.x, 1.4, 0.4);
    this.api.scene.cameras.main.shake(100, 0.004);
  }

  /** Slide a body `dx, dy` over the kick; a replica is told to slide itself. */
  private knock(f: Fighter, dx: number, dy: number, by: Owner): void {
    if (f.netGhost) {
      if (f === this.api.npc) this.relay(by, `dbt-kick:${Math.round(dx)}:${Math.round(dy)}`);
      return;
    }
    const sec = KICK_MS / 1000;
    this.knocks = this.knocks.filter((k) => k.f !== f);
    this.knocks.push({ f, vx: dx / sec, vy: dy / sec, until: this.now + KICK_MS });
  }

  private updateKnocks(dt: number): void {
    const now = this.now;
    this.knocks = this.knocks.filter((k) => now < k.until && this.alive(k.f));
    for (const k of this.knocks) {
      this.hold(k.f, 80);
      this.place(k.f, k.f.x + k.vx * dt, k.f.y + k.vy * dt);
    }
  }

  // ── F: Hessians ────────────────────────────────────────────────────────────

  /** Which Hessians the tab would buy now: 1 hitmen, 2 helicopter, 3 tank. */
  hessianTier(owner: Owner): number {
    const d = this.debtOf(owner, this.topDebtor(owner));
    return d >= TIER3_DEBT ? 3 : d >= TIER2_DEBT ? 2 : 1;
  }

  canHessians(owner: Owner): boolean {
    const s = this.side(owner);
    return !s.squad && !s.heli && !s.tank;
  }

  doHessians(owner: Owner): void {
    // Only the sim that holds the tab picks the tier; the other is told with `dbt-f`.
    if (!this.simulates(owner)) return;
    const debtor = this.topDebtor(owner);
    const tier = this.hessianTier(owner);
    const cost = tier === 3 ? TIER3_DEBT : tier === 2 ? TIER2_DEBT : Math.min(TIER1_COST, this.debtOf(owner, debtor));
    if (debtor && cost > 0) this.addDebt(owner, debtor, -cost);
    this.spawnHessians(owner, tier);
    this.relay(owner, `dbt-f:${tier}`);
  }

  private spawnHessians(owner: Owner, tier: number): void {
    const s = this.side(owner);
    const b = this.api.bounds;
    const f = this.fighter(owner);
    const now = this.now;
    this.avatar(owner)?.play('raise', this.aimOf(owner), 600);
    this.sfx(owner, 'ui-tab', f.x, 0.7, 0.5);
    if (tier === 1) {
      const hitmen: Hitman[] = [];
      for (let i = 0; i < HITMAN_COUNT; i++) {
        const hy = b.top + b.height * (i + 1) / (HITMAN_COUNT + 1);
        hitmen.push({ x: b.right + 30, y: hy, hx: b.right - HITMAN_HANG, hy, hp: HITMAN_HP, nextAt: now + 600 + i * 120, flashAt: 0, ang: Math.PI, dead: false });
      }
      s.squad = { hitmen, until: now + HITMAN_MS };
      this.sfx(owner, 'reload', b.right - 40, 1.1, 0.5);
      return;
    }
    if (tier === 2) {
      s.heli = { x: b.left - 90, y: b.top + 62, dir: 1, hp: HELI_HP, nextAt: now + 900, flashAt: 0, ang: Math.PI / 2, crashAt: 0, endAt: now + HELI_MS };
      this.sfx(owner, 'whoosh', b.left, 0.5, 0.6);
      return;
    }
    const t = this.nearestTarget(owner);
    const ty = Phaser.Math.Clamp(t?.y ?? b.centerY, b.top + 44, b.bottom - 44);
    const fromLeft = (t?.x ?? b.centerX) > b.centerX;
    s.tank = {
      x: fromLeft ? b.left - TANK_L - 10 : b.right + TANK_L + 10, y: ty, dir: fromLeft ? 1 : -1, hp: TANK_HP,
      mgAt: now + 700, shellAt: now + 1500, mgFlashAt: 0, shellFlashAt: 0, ang: fromLeft ? 0 : Math.PI, runAt: new Map(),
    };
    this.sfx(owner, 'gear-turn', fromLeft ? b.left : b.right, 0.5, 0.7);
  }

  /** Enemy shots and blasts against the Hessians — only on the owner's sim (it relays the deaths). */
  private hitUnits(owner: Owner, x: number, y: number, r: number, dmg: number): boolean {
    const s = this.side(owner);
    let hit = false;
    if (s.squad) {
      s.squad.hitmen.forEach((h, i) => {
        if (h.dead || Math.hypot(h.x - x, h.y - y) > HITMAN_R + r) return;
        hit = true;
        if (!this.simulates(owner)) return;
        h.hp -= dmg;
        if (h.hp <= 0) { this.killUnit(owner, 'h', i); this.relay(owner, `dbt-ux:h:${i}`); }
      });
    }
    if (s.heli && !s.heli.crashAt && Math.hypot(s.heli.x - x, s.heli.y - y) <= HELI_R + r) {
      hit = true;
      if (this.simulates(owner)) {
        s.heli.hp -= dmg;
        if (s.heli.hp <= 0) { this.killUnit(owner, 'c', 0); this.relay(owner, 'dbt-ux:c:0'); }
      }
    }
    if (s.tank && Math.abs(s.tank.x - x) <= TANK_L + r && Math.abs(s.tank.y - y) <= TANK_W + r) {
      hit = true;
      if (this.simulates(owner)) {
        s.tank.hp -= dmg;
        if (s.tank.hp <= 0) { this.killUnit(owner, 't', 0); this.relay(owner, 'dbt-ux:t:0'); }
      }
    }
    return hit;
  }

  private killUnit(owner: Owner, unit: string, i: number): void {
    const s = this.side(owner);
    if (unit === 'h' && s.squad) {
      const h = s.squad.hitmen[i];
      if (!h || h.dead) return;
      h.dead = true;
      this.booms.push({ x: h.x, y: h.y, r: 14, born: this.now, seed: 1 });
      this.sfx(owner, 'hit-medium', h.x, 0.8, 0.4);
    } else if (unit === 'c' && s.heli && !s.heli.crashAt) {
      s.heli.crashAt = this.now;
      this.sfx(owner, 'explosion-small', s.heli.x, 0.8, 0.5);
    } else if (unit === 't' && s.tank) {
      for (let k = 0; k < 4; k++) {
        this.booms.push({ x: s.tank.x + (Math.random() - 0.5) * 80, y: s.tank.y + (Math.random() - 0.5) * 40, r: 40 + k * 8, born: this.now + k * 90, seed: k });
      }
      this.sfx(owner, 'explosion-medium', s.tank.x, 0.6, 0.8);
      this.api.scene.cameras.main.shake(260, 0.008);
      s.tank = null;
    }
  }

  /** Enemy arena projectiles that run into a Hessian stop there (both sims; damage on the owner's). */
  private sweepUnitShots(): void {
    if (this.api.isInvasion) return;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.squad && !s.heli && !s.tank) continue;
      for (const obj of this.api.projectiles.getChildren()) {
        const p = obj as Projectile;
        if (!p.active || p.isHeal || p.isFromPlayer !== (owner === 'npc')) continue;
        if (!this.hitUnits(owner, p.x, p.y, 4, p.damage)) continue;
        p.setActive(false).setVisible(false);
        (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
      }
    }
  }

  /** Ruin's spikes and Gravity's Harvest: enemy hitmen, helicopter and tank in the circle are lost. */
  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    const owner: Owner = exceptOwner === 'player' ? 'npc' : 'player';
    const { squad, heli, tank } = this.side(owner);
    const kill = (unit: string, i: number, px: number, py: number): void => { n++; report?.(px, py); this.killUnit(owner, unit, i); };
    squad?.hitmen.forEach((h, i) => { if (!h.dead && Math.hypot(h.x - x, h.y - y) <= radius + HITMAN_R) kill('h', i, h.x, h.y); });
    if (heli && !heli.crashAt && Math.hypot(heli.x - x, heli.y - y) <= radius + HELI_R) kill('c', 0, heli.x, heli.y);
    if (tank && Math.abs(tank.x - x) <= TANK_L + radius && Math.abs(tank.y - y) <= TANK_W + radius) kill('t', 0, tank.x, tank.y);
    return n;
  }

  /**
   * Splice's Graft on the Hessians. An enemy hitman in the circle defects to the caster's squad (a
   * copy joins the end of it, the original is marked dead in place so both sims' unit indices stay
   * aligned); an enemy helicopter or tank changes sides only if the caster has none of that kind
   * (one per side). The caster's own get more health and harder-hitting guns.
   */
  graftSummons(x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    const mine = this.side(caster);
    const foe = this.side(caster === 'player' ? 'npc' : 'player');
    const now = this.now;
    let n = 0;
    const boost = (o: Hitman | Heli | Tank, base: number, px: number, py: number): void => {
      if (dryRun) {
        if (graftStacks(o) >= GRAFT_MAX_STACKS) return;
      } else {
        if (!graftBoost(o)) return;
        o.maxHp = (o.maxHp ?? base) * GRAFT_HP_MULT;
        o.hp *= GRAFT_HP_MULT;
      }
      report?.(px, py, false);
      n++;
    };
    // The caster's own first, so a defector is not boosted by the same cast.
    for (const h of mine.squad?.hitmen ?? []) {
      if (!h.dead && Math.hypot(h.x - x, h.y - y) <= radius + HITMAN_R) boost(h, HITMAN_HP, h.x, h.y);
    }
    if (mine.heli && !mine.heli.crashAt && Math.hypot(mine.heli.x - x, mine.heli.y - y) <= radius + HELI_R) {
      boost(mine.heli, HELI_HP, mine.heli.x, mine.heli.y);
    }
    if (mine.tank && Math.abs(mine.tank.x - x) <= TANK_L + radius && Math.abs(mine.tank.y - y) <= TANK_W + radius) {
      boost(mine.tank, TANK_HP, mine.tank.x, mine.tank.y);
    }
    if (foe.squad) {
      const sq = foe.squad;
      for (const h of sq.hitmen) {
        if (h.dead || Math.hypot(h.x - x, h.y - y) > radius + HITMAN_R) continue;
        report?.(h.x, h.y, true);
        n++;
        if (dryRun) continue;
        const copy: Hitman = { ...h, nextAt: now + 400, flashAt: 0 };
        h.dead = true;
        if (mine.squad) mine.squad.hitmen.push(copy);
        else mine.squad = { hitmen: [copy], until: sq.until };
      }
    }
    const heli = foe.heli;
    if (heli && !heli.crashAt && !mine.heli && Math.hypot(heli.x - x, heli.y - y) <= radius + HELI_R) {
      report?.(heli.x, heli.y, true);
      n++;
      if (!dryRun) { mine.heli = heli; foe.heli = null; heli.nextAt = now + 400; }
    }
    const tank = foe.tank;
    if (tank && !mine.tank && Math.abs(tank.x - x) <= TANK_L + radius && Math.abs(tank.y - y) <= TANK_W + radius) {
      report?.(tank.x, tank.y, true);
      n++;
      if (!dryRun) { mine.tank = tank; foe.tank = null; tank.runAt = new Map(); tank.mgAt = tank.shellAt = now + 400; }
    }
    return n;
  }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    if (this.api.isInvasion) return;
    const owner: Owner = attacker === 'player' ? 'npc' : 'player';
    this.hitUnits(owner, x, y, radius, damage);
  }

  private updateHessians(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const now = this.now;
    const b = this.api.bounds;
    if (s.squad) {
      const sq = s.squad;
      const leaving = now >= sq.until;
      for (const h of sq.hitmen) {
        if (h.dead) continue;
        const tx = leaving ? b.right + 40 : h.hx;
        h.x += Phaser.Math.Clamp(tx - h.x, -150 * dt, 150 * dt);
        // Hanging from one arm, he swings a little under the grip.
        h.y = h.hy + Math.sin(this.t * 2.3 + h.hy * 0.05) * 2.5;
        const t = this.nearestTarget(owner, h.x, h.y);
        if (t) h.ang = Math.atan2(t.y - h.y, t.x - h.x);
        if (!leaving && t && now >= h.nextAt && Math.abs(h.x - h.hx) < 10) {
          h.nextAt = now + HITMAN_GAP_MS + Math.random() * 160;
          h.flashAt = now;
          const mz = hitmanMuzzle(h.x, h.y, h.ang);
          this.fire(owner, 'smg', mz.x, mz.y, h.ang + (Math.random() - 0.5) * 2 * HITMAN_SPREAD, 640, HITMAN_DMG * graftDamageMult(h), 1500);
          this.sfx(owner, 'musket', h.x, 2.2, 0.12);
        }
      }
      if (sq.hitmen.every((h) => h.dead || (leaving && h.x > b.right + 30))) s.squad = null;
    }
    if (s.heli) {
      const h = s.heli;
      if (h.crashAt) {
        // Spiralling down, then gone in a fireball.
        h.x += h.dir * 120 * dt;
        h.y += 160 * dt;
        if (now - h.crashAt > 900) {
          this.booms.push({ x: h.x, y: h.y, r: 46, born: now, seed: 2 });
          this.sfx(owner, 'explosion-medium', h.x, 0.8, 0.7);
          this.api.scene.cameras.main.shake(180, 0.006);
          s.heli = null;
        }
      } else {
        const speed = (b.width + 180) / (HELI_MS / 1000);
        h.x += h.dir * speed * dt;
        h.y = b.top + 62 + Math.sin(this.t * 1.7) * 6;
        const t = this.nearestTarget(owner, h.x, h.y);
        if (t) h.ang = Math.atan2(t.y - h.y, t.x - h.x);
        if (t && now >= h.nextAt && h.x > b.left - 20 && h.x < b.right + 20) {
          h.nextAt = now + HELI_GAP_MS;
          h.flashAt = now;
          this.fire(owner, 'heli', h.x + Math.cos(h.ang) * 14, h.y + Math.sin(h.ang) * 14, h.ang + (Math.random() - 0.5) * 2 * HELI_SPREAD, 780, HELI_DMG * graftDamageMult(h), 1400);
          this.sfx(owner, 'musket', h.x, 1.9, 0.14);
        }
        if (h.x > b.right + 100 || now > h.endAt + 1500) s.heli = null;
      }
    }
    if (s.tank) {
      const k = s.tank;
      k.x += k.dir * TANK_SPEED * dt;
      const t = this.nearestTarget(owner, k.x, k.y);
      if (t) {
        const want = Math.atan2(t.y - k.y, t.x - k.x);
        k.ang += Phaser.Math.Angle.Wrap(want - k.ang) * Math.min(1, dt * 3);
      }
      const onField = k.x > b.left - 10 && k.x < b.right + 10;
      if (t && onField && now >= k.mgAt) {
        k.mgAt = now + TANK_MG_GAP_MS;
        k.mgFlashAt = now;
        const hx = k.x - k.dir * 4 - Math.cos(k.ang) * 6;
        const hy = k.y - Math.sin(k.ang) * 6;
        this.fire(owner, 'mg', hx + Math.cos(k.ang) * 18, hy + Math.sin(k.ang) * 18, k.ang + (Math.random() - 0.5) * 2 * TANK_MG_SPREAD, 700, TANK_MG_DMG * graftDamageMult(k), 1300);
        this.sfx(owner, 'musket', k.x, 2.4, 0.1);
      }
      if (t && onField && now >= k.shellAt) {
        k.shellAt = now + TANK_SHELL_GAP_MS;
        k.shellFlashAt = now;
        const bx = k.x - k.dir * 4 + Math.cos(k.ang) * 58;
        const by = k.y + Math.sin(k.ang) * 58;
        const life = Math.min(1600, (Math.hypot(t.x - bx, t.y - by) / 560) * 1000 + 60);
        this.fire(owner, 'shell', bx, by, k.ang, 560, TANK_SHELL_DMG * graftDamageMult(k), life, TANK_SHELL_SPLASH);
        this.sfx(owner, 'explosion-small', k.x, 0.6, 0.6);
        this.api.scene.cameras.main.shake(80, 0.003);
      }
      // Running them over.
      for (const v of this.targetsOf(owner)) {
        const r = this.bodyR(v) * 0.5;
        if (Math.abs(v.x - k.x) > TANK_L + r || Math.abs(v.y - k.y) > TANK_W + r) continue;
        if (now - (k.runAt.get(v) ?? -1e9) < TANK_RUN_GAP_MS) continue;
        k.runAt.set(v, now);
        this.hurt(owner, v, TANK_RUN_DMG * graftDamageMult(k), k.x, k.y);
        const side = v.y >= k.y ? 1 : -1;
        this.knock(v, k.dir * 30, side * 90, owner);
        this.sfx(owner, 'hit-heavy', v.x, 0.6, 0.7);
        this.api.scene.cameras.main.shake(140, 0.006);
      }
      if ((k.dir > 0 && k.x > b.right + TANK_L + 20) || (k.dir < 0 && k.x < b.left - TANK_L - 20)) s.tank = null;
    }
  }

  // ── Q: Death and Taxes ─────────────────────────────────────────────────────

  inTaxes(owner: Owner): boolean { return this.side(owner).q; }

  canTaxes(owner: Owner): boolean { return !this.side(owner).q && this.totalDebt(owner) > 0.5; }

  doTaxes(owner: Owner): void {
    const s = this.side(owner);
    if (this.simulates(owner) && this.totalDebt(owner) <= 0.5) return;
    s.q = true;
    s.qDebt = Math.max(1, this.totalDebt(owner));
    s.loaded = true;
    s.spent = 0;
    s.boltAutoEnd = 0;
    s.bolt = 0;
    s.boltOpen = false;
    s.spinUntil = 0;
    this.avatar(owner)?.play('raise', this.aimOf(owner), 700);
    this.sfx(owner, 'black-hole', this.fighter(owner).x, 0.6, 0.55);
    this.api.scene.cameras.main.flash(160, 10, 10, 12);
  }

  private endTaxes(owner: Owner): void {
    const s = this.side(owner);
    if (!s.q) return;
    s.q = false;
    s.loaded = true;
    this.sfx(owner, 'whoosh', this.fighter(owner).x, 0.6, 0.5);
  }

  /** Death and Taxes: whatever they land on him lands on nothing, and pays their tab down. */
  private absorb(owner: Owner, amount: number): boolean {
    const s = this.side(owner);
    if (s.q) {
      const debtor = this.nearestTarget(owner);
      this.addDebt(owner, debtor, -amount);
      return true;
    }
    if (this.bracing(owner)) {
      const t = this.nearestTarget(owner);
      if (!t || this.inFront(owner, t.x, t.y)) {
        this.retaliate(owner);
        this.sfx(owner, 'clang', this.fighter(owner).x, 1.1, 0.4);
        return true;
      }
    }
    return false;
  }

  /** Stand our absorber up on the hunter while it is needed, and put back what it replaced after. */
  private syncAbsorbers(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      const s = this.side(owner);
      const want = !!f && !f.netGhost && this.simulates(owner) && this.isDebt(owner) && this.alive(f) && (s.q || this.bracing(owner));
      const has = !!f && this.absorbers.has(f);
      if (want && !has) {
        const prev = f.damageAbsorber;
        this.absorbers.set(f, prev);
        f.damageAbsorber = (amount: number) => this.absorb(owner, amount) || (prev?.(amount) ?? false);
      } else if (!want && has) {
        f.damageAbsorber = this.absorbers.get(f) ?? null;
        this.absorbers.delete(f);
      }
    }
    // Bodies from a finished match.
    for (const [f, prev] of [...this.absorbers]) {
      if (f !== this.api.player && f !== this.api.npc) { f.damageAbsorber = prev; this.absorbers.delete(f); }
    }
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const [f, prev] of this.absorbers) f.damageAbsorber = prev;
    this.absorbers.clear();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.shots = [];
    this.knocks = [];
    this.booms = [];
    this.casings = [];
    this.t = 0;
    this.leftWasDown = false;
    this.clickLatched = false;
    this.grab = null;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx, this.skyGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.skyGfx = null;
    for (const tx of this.tabTexts.values()) tx.destroy();
    this.tabTexts.clear();
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
    if (!this.skyGfx) this.skyGfx = scene.add.graphics().setDepth(9.5);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new DebtAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isDebt('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isDebt('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isDebt('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isDebt('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isDebt('player') || this.isDebt('npc')) return false;
    if (this.shots.length || this.knocks.length || this.booms.length || this.casings.length || this.absorbers.size) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !BOTH.some((o) => {
      const s = this.side(o);
      return s.claw || s.squad || s.heli || s.tank || s.debt.size;
    });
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
      const s = this.side(owner);
      if (!this.isDebt(owner)) {
        // Nobody to collect: the tabs, the rifle and the stance go with him.
        s.debt.clear();
        s.q = false;
        s.braceUntil = 0;
        s.claw = null;
        s.rideVictim = null;
      }
      // Debtors who have left the field owe nothing any more.
      for (const f of [...s.debt.keys()]) if (!f.active || !f.scene) s.debt.delete(f);
      this.tickPassive(owner, dt);
      this.updateAutoBolt(owner);
      this.updateClaw(owner, dt);
      this.updateHessians(owner, dt);
      if (s.q && this.simulates(owner) && (this.totalDebt(owner) <= 0.5 || !this.alive(this.fighter(owner)))) {
        this.endTaxes(owner);
        this.relay(owner, 'dbt-qx');
      }
    }
    this.syncAbsorbers();
    this.sweepUnitShots();
    for (const obj of this.api.projectiles.getChildren()) this.blocksProjectile(obj as Projectile);
    this.updateShots(dt);
    this.updateKnocks(dt);
    this.relayDebt();
    const now = this.now;
    this.booms = this.booms.filter((bm) => now - bm.born < 500);
    for (const c of this.casings) {
      c.vy += 420 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.spin += dt * 14;
    }
    this.casings = this.casings.filter((c) => now - c.born < 650);
    this.draw();
    this.updateAvatars(delta);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    const sg = this.skyGfx!;
    gg.clear();
    ag.clear();
    sg.clear();
    const now = this.now;
    const t = this.t;
    const seen = new Set<Fighter>();

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      const f = this.fighter(owner);

      // Hessians.
      if (s.tank) {
        const k = s.tank;
        drawTank(gg, col, k.x, k.y, k.dir, k.ang, Math.max(0, 1 - (now - k.shellFlashAt) / 300), Math.max(0, 1 - (now - k.mgFlashAt) / 70), t, 1);
        drawUnitHp(ag, k.x, k.y - TANK_W - 18, 70, k.hp / (k.maxHp ?? TANK_HP));
      }
      if (s.squad) {
        for (const h of s.squad.hitmen) {
          if (h.dead) continue;
          drawHitman(ag, col, h.x, h.y, this.api.bounds.right, h.ang, Math.max(0, 1 - (now - h.flashAt) / 80), t, 1);
          drawUnitHp(ag, h.x - 6, h.y - HITMAN_BODY_R - 18, 22, h.hp / (h.maxHp ?? HITMAN_HP));
        }
      }
      if (s.heli) {
        const h = s.heli;
        const crash = h.crashAt ? Math.min(1, (now - h.crashAt) / 900) : 0;
        const tilt = h.crashAt ? crash * 2.6 : 0.12;
        drawHelicopter(sg, col, h.x, h.y, h.dir, tilt, h.ang, Math.max(0, 1 - (now - h.flashAt) / 70), t, 1, h.crashAt ? 1 : 0);
        if (!h.crashAt) drawUnitHp(sg, h.x, h.y - 34, 50, h.hp / (h.maxHp ?? HELI_HP));
      }

      // The claw on its cable.
      if (s.claw && this.alive(f)) {
        const g = this.gripSpot(owner);
        const ang = Math.atan2(s.claw.y - g.y, s.claw.x - g.x);
        drawClaw(ag, col, g.x, g.y, s.claw.x, s.claw.y, ang, s.claw.phase === 'hooked');
      }

      // Tabs over the debtors' heads.
      for (const [d, amt] of s.debt) {
        if (!this.alive(d) || amt < 0.5) continue;
        seen.add(d);
        const pop = Math.max(0, 1 - (now - (s.debtPopAt.get(d) ?? 0)) / 260);
        const y = d.y - 52;
        drawDebtTab(ag, col, d.x, y, amt, TAB_FULL, pop, d.forceInvisible ? 0 : Math.max(0.3, d.alpha));
        let tx = this.tabTexts.get(d);
        if (!tx) {
          tx = this.api.scene.add.text(0, 0, '', {
            fontSize: '11px', fontFamily: FONT_UI, color: '#b8f0a8', stroke: '#000000', strokeThickness: 3,
          }).setOrigin(0.5, 1).setDepth(6.3);
          this.tabTexts.set(d, tx);
        }
        tx.setText(`$${Math.round(amt)}`).setPosition(d.x, y - 5).setVisible(!d.forceInvisible).setScale(1 + pop * 0.25);
      }

      if (!this.isDebt(owner) || !this.alive(f)) continue;
      const alpha = f.forceInvisible ? 0 : f.alpha;
      const aim = this.aimOf(owner);
      // The rifle.
      if (this.bracing(owner)) {
        // Braced across the front, held level.
        const cx = f.x + Math.cos(aim) * 20;
        const cy = f.y + Math.sin(aim) * 20;
        const across = aim + Math.PI / 2;
        drawRifle(ag, col, cx - Math.cos(across) * 6, cy - Math.sin(across) * 6, across, 1.05, 0, alpha);
        const k = (s.braceUntil - now) / this.braceMs(owner);
        ag.lineStyle(2, col(DB.brass), 0.35 * alpha * Math.min(1, k * 4));
        ag.beginPath();
        ag.arc(f.x, f.y, this.bodyR(f) + BRACE_REACH, aim - BRACE_HALF, aim + BRACE_HALF);
        ag.strokePath();
      } else if (s.claw?.phase !== 'hooked' && s.kickAt <= now) {
        const g = this.gripSpot(owner);
        const spin = s.q && s.spinUntil > now ? (1 - (s.spinUntil - now) / SPIN_MS) * TAU : 0;
        drawRifle(ag, col, g.x, g.y, aim + spin, s.q ? 0.95 : 1, s.bolt, alpha);
        const fk = (now - s.flashAt) / 90;
        if (fk < 1) {
          const m = rifleMuzzle(g.x, g.y, aim, 1);
          drawMuzzleFlash(ag, col, m.x, m.y, aim, fk, 1.3);
        }
      }
      const sk = (now - s.shotgunFlashAt) / 110;
      if (sk < 1) {
        const g = this.gripSpot(owner);
        const m = rifleMuzzle(g.x, g.y, aim, 1);
        drawMuzzleFlash(ag, col, m.sx, m.sy, aim, sk, 1.8);
      }
      // The kickflip: a swoosh round the boot.
      if (s.kickAt > now) {
        const k = 1 - (s.kickAt - now) / KICK_MS;
        ag.lineStyle(3, col(DB.brassLit), 0.7 * (1 - k));
        ag.beginPath();
        ag.arc(f.x, f.y, 26, aim - Math.PI * 0.2 + k * TAU, aim + Math.PI * 0.6 + k * TAU);
        ag.strokePath();
      }
      // Repeater: the rounds still in the rifle.
      if (this.focus(owner, 'repeater') && s.loaded && !s.q && alpha > 0) {
        for (let i = 0; i < REPEATER_ROUNDS; i++) {
          const x = f.x + (i - (REPEATER_ROUNDS - 1) / 2) * 9;
          const y = f.y + this.bodyR(f) + 14;
          const left = i < REPEATER_ROUNDS - s.spent;
          ag.fillStyle(left ? col(DB.brassLit) : 0x000000, (left ? 1 : 0.35) * alpha);
          ag.fillRoundedRect(x - 2.5, y - 6, 5, 12, 2);
        }
      }
      // The bolt to work by hand.
      if (owner === 'player' && this.simulates('player') && !s.q && !s.loaded) {
        const dir = this.grab ? this.grab.dir : (Math.cos(aim) >= 0 ? 1 : -1);
        drawBoltWidget(ag, col, f.x, f.y + 54, dir, s.bolt, s.boltOpen, !!this.grab, t);
      }
    }

    for (const c of this.casings) drawCasing(ag, this.col('player'), c.x, c.y, c.spin, 1 - (now - c.born) / 650);
    for (const sh of this.shots) {
      const col = this.col(sh.owner);
      const ang = Math.atan2(sh.vy, sh.vx);
      if (sh.kind === 'pellet') drawPellet(ag, col, sh.x, sh.y, ang, 1);
      else if (sh.kind === 'bullet') drawBullet(ag, col, sh.x, sh.y, ang, 16, 2.2, DB.brass, 1);
      else if (sh.kind === 'shell') {
        ag.fillStyle(col(DB.oliveDark), 1);
        ag.fillEllipse(sh.x, sh.y, 9, 9);
        drawBullet(ag, col, sh.x, sh.y, ang, 10, 3, DB.fire, 1);
      } else drawBullet(ag, col, sh.x, sh.y, ang, 8, 1.4, sh.kind === 'heli' ? DB.fire : DB.brass, 0.95);
    }
    for (const bm of this.booms) {
      if (now < bm.born) continue;
      drawBoom(ag, this.col('player'), bm.x, bm.y, bm.r, (now - bm.born) / 500, bm.seed);
    }
    for (const [d, tx] of [...this.tabTexts]) {
      if (!seen.has(d)) { tx.destroy(); this.tabTexts.delete(d); }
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
      if (av instanceof DebtAvatar) av.dark += ((s.q ? 1 : 0) - av.dark) * Math.min(1, delta / 250);
      av.setHold(this.bracing(owner) ? 'brace' : s.rideVictim ? 'reach' : 'gun', ang);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    const leftDown = pointer.leftButtonDown();
    const leftJust = leftDown && !this.leftWasDown;
    this.leftWasDown = leftDown;
    if (!leftDown) { this.clickLatched = false; this.grab = null; }
    if (!this.isDebt('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const s = this.sides.player;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;

    if (!s.q && !s.loaded) {
      // Working the bolt: grab it, drag it back, then forward.
      if (leftJust) {
        const dir = Math.cos(this.aimOf('player')) >= 0 ? 1 : -1;
        this.grab = { x: pointer.worldX, dir, from: s.bolt };
        this.clickLatched = true;
      }
      if (leftDown && this.grab) {
        const pulled = (this.grab.x - pointer.worldX) * this.grab.dir;
        s.bolt = Phaser.Math.Clamp(this.grab.from + pulled / BOLT_TRAVEL, 0, 1);
        if (!s.boltOpen && s.bolt >= 0.92) {
          s.boltOpen = true;
          this.ejectCasing('player');
          this.sfx('player', 'reload', p.x, 1.5, 0.4);
        }
        if (s.boltOpen && s.bolt <= 0.08) {
          s.loaded = true;
          s.boltOpen = false;
          s.bolt = 0;
          this.grab = null;
          this.sfx('player', 'clang', p.x, 1.9, 0.35);
        }
      }
    } else if (leftJust && !this.clickLatched && this.canFire('player')) {
      p.castAbility(DEBT_ID.bolt, ctx());
    }

    if (just(eKey) && !this.bracing('player')) p.castAbility(DEBT_ID.cycle, ctx());
    if (just(rKey) && this.canShark('player')) p.castAbility(DEBT_ID.shark, ctx());
    if (just(fKey) && this.canHessians('player')) p.castAbility(DEBT_ID.hessians, ctx());
    if (just(qKey) && this.canTaxes('player')) p.castAbility(DEBT_ID.taxes, ctx());
  }

  getPlayerSpeedMult(): number { return this.isDebt('player') && this.sides.player.q ? Q_SPEED_MULT : 1; }
  getNpcSpeedMult(): number { return this.isDebt('npc') && this.sides.npc.q ? Q_SPEED_MULT : 1; }

  private playerMoved(): boolean {
    const s = this.sides.player;
    return !!s.rideVictim || this.knocks.some((k) => k.f === this.api.player);
  }

  playerVelocity(): { vx: number; vy: number } | null {
    return this.playerMoved() ? { vx: 0, vy: 0 } : null;
  }

  isPlayerControlLost(): boolean { return this.playerMoved(); }

  locksNpc(): boolean {
    return this.simulates('npc') && (!!this.sides.npc.rideVictim || this.knocks.some((k) => k.f === this.api.npc && this.isDebt('npc')));
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === DEBT_ID.bolt) {
      if (s.q) return s.spinUntil > time ? 1 - (s.spinUntil - time) / SPIN_MS : null;
      return s.loaded ? null : (s.boltOpen ? 0.5 + 0.5 * (1 - s.bolt) : 0.5 * s.bolt);
    }
    if (abilityId === DEBT_ID.cycle && s.braceUntil > time) return (s.braceUntil - time) / this.braceMs('player');
    if (abilityId === DEBT_ID.taxes && s.q) return Phaser.Math.Clamp(this.totalDebt('player') / s.qDebt, 0, 1);
    if (abilityId === DEBT_ID.taxes && this.totalDebt('player') <= 0.5) return 0;
    return null;
  }

  /** Online pseudo-casts: anything `dbt-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('dbt-')) return false;
    const [head, a, b] = id.split(':');
    const s = this.sides.npc;
    switch (head) {
      case 'dbt-d': {
        const n = Number(a);
        if (Number.isFinite(n)) {
          const f = this.api.player;
          if (n <= 0) s.debt.delete(f);
          else {
            if (Math.round(s.debt.get(f) ?? 0) !== n) s.debtPopAt.set(f, this.now);
            s.debt.set(f, n);
          }
        }
        break;
      }
      case 'dbt-f': {
        const tier = Number(a);
        if (tier >= 1 && tier <= 3) this.spawnHessians('npc', tier);
        break;
      }
      case 'dbt-hk':
        if (s.claw && this.alive(this.api.player)) this.hook('npc', this.api.player);
        break;
      case 'dbt-kick': {
        const dx = Number(a);
        const dy = Number(b);
        if (Number.isFinite(dx) && Number.isFinite(dy)) this.knock(this.api.player, dx, dy, 'npc');
        break;
      }
      case 'dbt-rt': {
        const ang = Number(a) / 100;
        const f = this.api.npc;
        if (Number.isFinite(ang) && this.alive(f)) {
          const g = this.gripSpot('npc');
          const m = rifleMuzzle(g.x, g.y, ang, 1);
          this.shotgun('npc', m.sx, m.sy, ang, RET_PELLETS, RET_DMG, RET_SPREAD);
        }
        break;
      }
      case 'dbt-blk':
        // The other sim saw one of its shots stop on our brace.
        if (this.isDebt('player') && this.bracing('player')) this.retaliate('player');
        break;
      case 'dbt-ux':
        this.killUnit('npc', a, Number(b) || 0);
        break;
      case 'dbt-qx':
        this.endTaxes('npc');
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Terminal Taxes → everything: the tab is the resource. Cycle of Debt is the cheap way to grow
  //     it (+15% on the first answer), so the bot braces into incoming fire.
  //   Debt → Loan Shark: the kick scales with the tab, so the claw waits for a fat one (≥45).
  //   Debt → Hessians: the tier is bought with the tab — the bot holds F for the tank (150), or
  //     settles for the helicopter (60) when it is losing; hitmen only to harass at range.
  //   Debt → Death and Taxes: only worth it on a big tab (≥70) — the bot then walks in and shoots
  //     it down, since their hits can't hurt it any more.

  /** Enemy shots heading at the bot right now. */
  npcIncomingShots(range = 260): number {
    const n = this.api.npc;
    let c = 0;
    for (const obj of this.api.projectiles.getChildren()) {
      const p = obj as Projectile;
      if (!p.active || !p.isFromPlayer || p.isHeal) continue;
      if (Math.hypot(p.x - n.x, p.y - n.y) > range) continue;
      const v = (p.body as Phaser.Physics.Arcade.Body | null)?.velocity;
      if (v && v.x * (n.x - p.x) + v.y * (n.y - p.y) > 0) c++;
    }
    return c;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const self = b.self;
    const s = this.sides.npc;
    const bounds = this.api.bounds;
    const owed = this.debtOf('npc', t);

    if (s.rideVictim || s.kickAt > this.now) return null;

    if (s.q) {
      // Death and Taxes: their hits are worthless now — walk in and shoot the tab down.
      if (b.dist > 220) b.moveToward(t.x, t.y, 180);
      return this.canFire('npc') && owed > 0 ? cast(DEBT_ID.bolt) : null;
    }

    if (!b.skipSpecials) {
      if (owed >= 70 && this.canTaxes('npc')) {
        const c = cast(DEBT_ID.taxes);
        if (c) return c;
      }
      if (!this.bracing('npc') && (this.npcIncomingShots() >= 1 || b.dist < 110)) {
        const c = cast(DEBT_ID.cycle, t.x, t.y);
        if (c) return c;
      }
      // Repo Man claws whenever it can: every kick is health.
      if ((owed >= 45 || this.focus('npc', 'repoman')) && b.dist < this.clawRange('npc') - 30 && this.canShark('npc')) {
        const c = cast(DEBT_ID.shark, t.x, t.y);
        if (c) return c;
      }
      if (this.canHessians('npc')) {
        const tier = this.hessianTier('npc');
        const want = tier === 3 || (tier === 2 && b.hpRatio < 0.5) || (tier === 1 && owed < 10 && b.dist > 320);
        if (want) {
          const c = cast(DEBT_ID.hessians);
          if (c) return c;
        }
      }
    }

    if (this.bracing('npc')) { b.stop(); return null; }

    // A rifleman's distance.
    const want = 300;
    if (b.dist < want - 110) {
      const away = Math.atan2(self.y - t.y, self.x - t.x);
      const gx = Phaser.Math.Clamp(self.x + Math.cos(away) * 150, bounds.left + 40, bounds.right - 40);
      const gy = Phaser.Math.Clamp(self.y + Math.sin(away) * 150, bounds.top + 40, bounds.bottom - 40);
      b.moveToward(gx, gy, 10);
    } else if (b.dist > want + 200) {
      b.moveToward(t.x, t.y, want);
    }
    return this.canFire('npc') ? cast(DEBT_ID.bolt) : null;
  }
}
