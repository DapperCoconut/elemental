import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import { SUB, SubColorFn, SubterfugeFx } from './SubterfugeVisuals';
import { sweepCircle } from './SubterfugeGuns';
import {
  VAULT_R, drawBurstNotes, drawCamera, drawCameraBolt, drawCameraCone, drawLooseCash, drawVault,
} from './SubterfugeHeistVisuals';

type Owner = 'player' | 'npc';

// ── The numbers ───────────────────────────────────────────────────────────

/** Q+ Grand Larceny: the most that can be staked on one job. */
export const HEIST_POOL_MAX = 5;
/** The safe's health by what was staked, 0–5. */
export const HEIST_HP = [150, 220, 300, 390, 490, 600] as const;
/** Cameras on the wall by stake. */
const HEIST_CAMS = [0, 0, 0, 1, 2, 3] as const;
const HEIST_BURSTS = 3;
const BURST_GAP_MS = 2000;
/** Bundles in each burst: two, and one more for every note staked. */
export const heistBundles = (tier: number): number => 2 + tier;
/** Morale: how much of a recruit's full loyalty comes back per note staked. */
const MORALE_PER_CASH = 0.2;
/** Promotions the whole crew gets when it cracks. */
export const heistPromotion = (tier: number): number => (tier >= 4 ? 2 : tier >= 2 ? 1 : 0);
/** Who walks out of the vault. */
export const HEIST_TROOPS: ReadonlyArray<{ level: number; crew: ReadonlyArray<'thug' | 'enforcer' | 'sniper'> }> = [
  { level: 0, crew: [] }, { level: 0, crew: [] }, { level: 0, crew: [] }, { level: 0, crew: [] },
  { level: 1, crew: ['thug', 'thug'] },
  { level: 2, crew: ['enforcer', 'sniper', 'thug'] },
];

const OPEN_SWING_MS = 700;
/** The empty vault goes a while after the last burst. The cash does not. */
const VAULT_LINGER_MS = 1600;
const LOOT_FLIGHT_MS = 520;
const LOOT_PICKUP_R = 30;

const CAM_RANGE = 330;
const CAM_HALF = Phaser.Math.DegToRad(22);
const CAM_SWING = Phaser.Math.DegToRad(48);
const CAM_TRACK = 2.4;
const CAM_SPOT_MS = 350;
const CAM_FIRE_MS = 600;
const BOLT_SPEED = 340;
const BOLT_DMG = 4;
const BOLT_HIT_R = 17;

// ── What is on the field ──────────────────────────────────────────────────

interface Cam {
  x: number; y: number;
  /** The way it hangs, and the way it is looking now. */
  rest: number; angle: number;
  phase: number;
  alert: number;
  nextShotAt: number;
  shotAt: number;
}

interface Safe {
  owner: Owner;
  tier: number;
  x: number; y: number; r: number;
  hp: number; maxHp: number;
  bornAt: number;
  hitAt: number;
  /** When it was cracked, or 0. */
  crackedAt: number;
  bursts: number;
  spin: number;
  cams: Cam[];
  /** What the other machine was last told, and when. */
  sentHp: number; sentAt: number;
}

interface Loot { id: number; owner: Owner; x: number; y: number; fromX: number; fromY: number; bornAt: number }
interface Bolt { owner: Owner; x: number; y: number; vx: number; vy: number; diesAt: number }

export interface HeistHost {
  get scene(): Phaser.Scene;
  fighter(owner: Owner): Fighter;
  /** An online replica: its owner's machine runs the safe, and tells us. */
  ghost(owner: Owner): boolean;
  col(owner: Owner): SubColorFn;
  fx(owner: Owner): SubterfugeFx;
  bounds(): Phaser.Geom.Rectangle;
  hasRoom(owner: Owner): boolean;
  /** One note, picked up off the floor. */
  bank(owner: Owner): void;
  /** The crew's share: loyalty back (as a part of the whole), and promotions. */
  payCrew(owner: Owner, loyalty: number, levels: number): void;
  /** Someone steps out of the vault. */
  release(owner: Owner, type: 'thug' | 'enforcer' | 'sniper', level: number, x: number, y: number): void;
  tell(msg: string): void;
}

/**
 * Q — Heist. A safe drops in at the top of the screen; the boss and his crew break it; it pays out in three bursts of
 * loose cash that lies there until he walks over it. Q+ (Grand Larceny) stakes up to five notes on the next one.
 */
export class SubterfugeHeist {
  private safes: Safe[] = [];
  private loot: Loot[] = [];
  private bolts: Bolt[] = [];
  private lootSeq = 0;
  private staked = { player: 0, npc: 0 };
  private stakedAt = { player: -9999, npc: -9999 };

  constructor(private host: HeistHost) {}

  private get now(): number { return this.host.scene.time.now; }

  reset(): void {
    this.safes = [];
    this.loot = [];
    this.bolts = [];
    this.staked = { player: 0, npc: 0 };
    this.stakedAt = { player: -9999, npc: -9999 };
  }

  // ── The pool ────────────────────────────────────────────────────────────

  pool(owner: Owner): number { return this.staked[owner]; }
  sinceStake(owner: Owner): number { return this.now - this.stakedAt[owner]; }
  stake(owner: Owner): void {
    this.staked[owner] = Math.min(HEIST_POOL_MAX, this.staked[owner] + 1);
    this.stakedAt[owner] = this.now;
  }

  // ── The job ─────────────────────────────────────────────────────────────

  /** This side's safe, still shut, or null. */
  target(owner: Owner): { x: number; y: number; r: number } | null {
    return this.shut(owner) ?? null;
  }
  private shut(owner: Owner): Safe | undefined { return this.safes.find((s) => s.owner === owner && s.crackedAt === 0); }

  /** Set the safe down and spend the pool on it. False while one is still standing. */
  start(owner: Owner): boolean {
    if (this.shut(owner)) return false;
    const tier = this.staked[owner];
    this.staked[owner] = 0;
    const b = this.host.bounds(), cam = this.host.scene.cameras.main;
    // What is on screen, not the whole room. (Not `worldView`: under supersampling that is the backbuffer.)
    const a = cam.getWorldPoint(0, 0), z = cam.getWorldPoint(cam.width, cam.height);
    const top = Math.max(b.y, a.y);
    const mid = (Math.max(a.x, b.x) + Math.min(z.x, b.right)) / 2;
    const r = VAULT_R[tier];
    const x = Phaser.Math.Clamp(mid, b.x + r + 20, b.right - r - 20);
    const y = top + 52 + r * 0.92 + (tier >= 3 ? 12 : 0);
    this.place(owner, tier, x, y);
    if (owner === 'player') this.host.tell(`subx-safe:${tier}:${Math.round(x)}:${Math.round(y)}`);
    return true;
  }

  private place(owner: Owner, tier: number, x: number, y: number): void {
    const r = VAULT_R[tier], b = this.host.bounds();
    const cam = (cx: number, cy: number, rest: number, phase: number): Cam => ({
      x: Phaser.Math.Clamp(cx, b.x + 24, b.right - 24), y: cy, rest, angle: rest, phase, alert: 0, nextShotAt: 0, shotAt: -9999,
    });
    // One on the right, then one each side, then one under the vault itself.
    const cams = [
      cam(x + r + 120, y - 18, Math.PI * 0.6, 0),
      cam(x - r - 120, y - 18, Math.PI * 0.4, 1.7),
      cam(x, y + r * 0.92 + 30, Math.PI / 2, 3.1),
    ].slice(0, HEIST_CAMS[tier]);
    this.safes.push({
      owner, tier, x, y, r, hp: HEIST_HP[tier], maxHp: HEIST_HP[tier], bornAt: this.now, hitAt: -9999,
      crackedAt: 0, bursts: 0, spin: 0, cams, sentHp: HEIST_HP[tier], sentAt: 0,
    });
    this.host.fx(owner).smoke(x, y + r, 12, { speed: 150, size: 10, life: 620, depth: 6 });
    this.host.fx(owner).ring(x, y, r * 0.6, r * 1.8, SUB.brass, 420, 6, 3);
    this.host.scene.cameras.main.shake(180, 0.004 + tier * 0.001);
    Sfx.playAt('stone-slam', x, { volume: 0.6, rate: 0.9 - tier * 0.05 });
  }

  // ── Breaking it ─────────────────────────────────────────────────────────

  /** Where along the line from a to b this side's own shut safe is met, 0–1, or null. */
  meets(owner: Owner, ax: number, ay: number, bx: number, by: number): number | null {
    const s = this.shut(owner);
    return s ? sweepCircle(ax, ay, bx, by, s.x, s.y, s.r * 0.95) : null;
  }

  /** The owner's side has hit its safe. Returns the damage that counted. */
  hit(owner: Owner, dmg: number): number {
    const s = this.shut(owner);
    if (!s || dmg <= 0) return 0;
    if (this.now - s.hitAt > 70) Sfx.playAt('clang', s.x, { volume: 0.16, rate: 1.25 });
    s.hitAt = this.now;
    s.spin += dmg * 0.05;
    // A replica's safe is as whole as its owner's machine says.
    if (this.host.ghost(owner)) return dmg;
    s.hp -= dmg;
    if (s.hp <= 0) this.crack(s);
    return dmg;
  }

  /** The same for a blast. */
  blast(owner: Owner, x: number, y: number, radius: number, dmg: number): void {
    const s = this.shut(owner);
    if (s && Phaser.Math.Distance.Between(x, y, s.x, s.y) <= radius + s.r) this.hit(owner, dmg);
  }

  private crack(s: Safe): void {
    s.hp = 0;
    s.crackedAt = this.now;
    const fx = this.host.fx(s.owner);
    fx.flash(s.x, s.y, s.r, 11, SUB.gold);
    fx.deal(s.x, s.y, s.r * 2.4, { notes: 14 + s.tier * 4, rings: 3, duration: 720, color: SUB.gold });
    fx.smoke(s.x, s.y, 10, { speed: 170, size: 10, life: 760, depth: 11 });
    this.host.scene.cameras.main.shake(260, 0.006 + s.tier * 0.001);
    Sfx.playAt('explosion-medium', s.x, { volume: 0.7 });
    Sfx.playAt('jackpot', s.x, { volume: 0.55 });
    if (this.host.ghost(s.owner)) return;
    if (s.owner === 'player') this.host.tell('subx-crack');
    if (s.tier > 0) this.host.payCrew(s.owner, s.tier * MORALE_PER_CASH, heistPromotion(s.tier));
  }

  private burst(s: Safe): void {
    const fx = this.host.fx(s.owner);
    fx.anim(11, 700, (g, k) => drawBurstNotes(g, this.host.col(s.owner), s.x, s.y, k, this.now / 1000));
    Sfx.playAt('money', s.x, { volume: 0.7, rate: 0.9 + s.bursts * 0.08 });
    if (this.host.ghost(s.owner)) return;
    const b = this.host.bounds(), n = heistBundles(s.tier), sent: string[] = [];
    for (let i = 0; i < n; i++) {
      // Out of the door and down the floor, fanned so no two lie on each other.
      const a = Math.PI * (0.12 + (0.76 * (i + 0.5)) / n) + Phaser.Math.FloatBetween(-0.1, 0.1);
      const d = s.r + 60 + Math.random() * 130;
      const x = Phaser.Math.Clamp(s.x + Math.cos(a) * d * 1.25, b.x + 26, b.right - 26);
      const y = Phaser.Math.Clamp(s.y + Math.sin(a) * d, b.y + 26, b.bottom - 26);
      const id = ++this.lootSeq;
      this.loot.push({ id, owner: s.owner, x, y, fromX: s.x, fromY: s.y, bornAt: this.now });
      sent.push(`${id},${Math.round(x)},${Math.round(y)}`);
    }
    if (s.owner === 'player') this.host.tell(`subx-loot:${sent.join(';')}`);
    // The men inside come out with the last of it.
    if (s.bursts === HEIST_BURSTS) {
      const t = HEIST_TROOPS[s.tier];
      t.crew.forEach((type, i) => this.host.release(s.owner, type, t.level,
        s.x + (i - (t.crew.length - 1) / 2) * 62, s.y + s.r + 34));
    }
  }

  // ── Per frame ───────────────────────────────────────────────────────────

  update(delta: number): void {
    const now = this.now, dt = delta / 1000;
    for (let i = this.safes.length - 1; i >= 0; i--) {
      const s = this.safes[i];
      s.spin *= Math.pow(0.1, dt);
      if (s.crackedAt > 0) {
        while (s.bursts < HEIST_BURSTS && now >= s.crackedAt + (s.bursts + 1) * BURST_GAP_MS) { s.bursts++; this.burst(s); }
        if (now > s.crackedAt + HEIST_BURSTS * BURST_GAP_MS + VAULT_LINGER_MS) this.safes.splice(i, 1);
        continue;
      }
      // The other machine draws the bar; it only needs telling now and then.
      if (s.owner === 'player' && s.hp !== s.sentHp && now - s.sentAt > 250) {
        s.sentHp = s.hp; s.sentAt = now;
        this.host.tell(`subx-dent:${Math.ceil(s.hp)}`);
      }
      if (now - s.bornAt > 900) for (const c of s.cams) this.watch(s, c, now, dt);
    }
    this.updateBolts(now, dt);
    this.updateLoot(now);
  }

  /** One camera: sweep until it sees him, turn with him while it does, and shoot once it is sure. */
  private watch(s: Safe, c: Cam, now: number, dt: number): void {
    const f = this.host.fighter(s.owner);
    const a = Math.atan2(f.y - c.y, f.x - c.x);
    const sees = f.active && f.hp > 0 && !f.forceInvisible
      && Phaser.Math.Distance.Between(f.x, f.y, c.x, c.y) <= CAM_RANGE
      && Math.abs(Phaser.Math.Angle.Wrap(a - c.angle)) <= CAM_HALF;
    if (!sees) {
      c.alert = Math.max(0, c.alert - dt * 1.4);
      const want = c.rest + Math.sin(now / 1000 * 0.8 + c.phase) * CAM_SWING;
      c.angle = Phaser.Math.Angle.RotateTo(c.angle, want, CAM_TRACK * 0.6 * dt);
      return;
    }
    if (c.alert === 0) Sfx.playAt('digital-beep', c.x, { volume: 0.35, rate: 1.5 });
    c.angle = Phaser.Math.Angle.RotateTo(c.angle, a, CAM_TRACK * dt);
    c.alert = Math.min(1, c.alert + (dt * 1000) / CAM_SPOT_MS);
    if (c.alert < 1 || now < c.nextShotAt) return;
    c.nextShotAt = now + CAM_FIRE_MS;
    c.shotAt = now;
    this.bolts.push({
      owner: s.owner, x: c.x + Math.cos(c.angle) * 20, y: c.y + Math.sin(c.angle) * 20,
      vx: Math.cos(a) * BOLT_SPEED, vy: Math.sin(a) * BOLT_SPEED, diesAt: now + 2600,
    });
    Sfx.playAt('zap', c.x, { volume: 0.3, rate: 1.3 });
  }

  private updateBolts(now: number, dt: number): void {
    const b = this.host.bounds();
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const o = this.bolts[i];
      const f = this.host.fighter(o.owner);
      const nx = o.x + o.vx * dt, ny = o.y + o.vy * dt;
      const k = f.active && f.hp > 0 ? sweepCircle(o.x, o.y, nx, ny, f.x, f.y, BOLT_HIT_R) : null;
      o.x = nx; o.y = ny;
      if (k !== null) {
        this.host.fx(o.owner).flash(f.x, f.y, 12, 11, SUB.scarlet);
        // His own job, so his own machine deals it.
        if (!this.host.ghost(o.owner)) f.takeDamage(BOLT_DMG, { selfInflicted: true });
      }
      if (k !== null || now > o.diesAt || nx < b.x || nx > b.right || ny < b.y || ny > b.bottom) this.bolts.splice(i, 1);
    }
  }

  private updateLoot(now: number): void {
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const l = this.loot[i];
      if (this.host.ghost(l.owner) || now - l.bornAt < LOOT_FLIGHT_MS) continue;
      const f = this.host.fighter(l.owner);
      if (!f.active || f.hp <= 0 || !this.host.hasRoom(l.owner)) continue;
      if (Phaser.Math.Distance.Between(f.x, f.y, l.x, l.y) > LOOT_PICKUP_R) continue;
      this.loot.splice(i, 1);
      this.pickedUp(l);
      this.host.bank(l.owner);
      if (l.owner === 'player') this.host.tell(`subx-got:${l.id}`);
    }
  }
  private pickedUp(l: Loot): void {
    const f = this.host.fighter(l.owner);
    this.host.fx(l.owner).payment(l.x, l.y, f.x, f.y, { count: 2, depth: 11 });
    this.host.fx(l.owner).ring(l.x, l.y, 5, 24, SUB.moneyGreen, 280, 6, 2);
    Sfx.playAt('money', l.x, { volume: 0.4, rate: 1.3 });
  }

  // ── Bot reads ───────────────────────────────────────────────────────────

  /** The nearest bundle this side could pick up now, or null. */
  nearestLoot(owner: Owner): { x: number; y: number } | null {
    if (!this.host.hasRoom(owner)) return null;
    const f = this.host.fighter(owner);
    let best: Loot | null = null, bd = Infinity;
    for (const l of this.loot) {
      if (l.owner !== owner) continue;
      const d = Phaser.Math.Distance.Between(f.x, f.y, l.x, l.y);
      if (d < bd) { bd = d; best = l; }
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  // ── Online ──────────────────────────────────────────────────────────────

  /** The other player's heist, as their machine reports it. `mirror` turns their x into ours. */
  replay(head: string, args: string[], mirror: (x: number) => number): void {
    switch (head) {
      case 'stake': this.stake('npc'); break;
      case 'safe': {
        const tier = Phaser.Math.Clamp(Number(args[0]) || 0, 0, HEIST_POOL_MAX);
        this.staked.npc = 0;
        this.safes = this.safes.filter((s) => s.owner !== 'npc' || s.crackedAt > 0);
        this.place('npc', tier, mirror(Number(args[1])), Number(args[2]));
        break;
      }
      case 'dent': { const s = this.shut('npc'); if (s) { s.hp = Phaser.Math.Clamp(Number(args[0]) || 1, 1, s.maxHp); s.hitAt = this.now; } break; }
      case 'crack': { const s = this.shut('npc'); if (s) this.crack(s); break; }
      case 'loot': {
        const s = this.safes.find((k) => k.owner === 'npc' && k.crackedAt > 0);
        for (const one of (args[0] ?? '').split(';')) {
          const [id, x, y] = one.split(',').map(Number);
          if (![id, x, y].every(Number.isFinite)) continue;
          const mx = mirror(x);
          this.loot.push({ id, owner: 'npc', x: mx, y, fromX: s?.x ?? mx, fromY: s?.y ?? y, bornAt: this.now });
        }
        break;
      }
      case 'got': {
        const i = this.loot.findIndex((l) => l.owner === 'npc' && l.id === Number(args[0]));
        if (i >= 0) this.pickedUp(this.loot.splice(i, 1)[0]);
        break;
      }
      default: break;
    }
  }

  // ── Painting ────────────────────────────────────────────────────────────

  paint(ground: Phaser.GameObjects.Graphics, world: Phaser.GameObjects.Graphics, air: Phaser.GameObjects.Graphics): void {
    const now = this.now, t = now / 1000;
    for (const s of this.safes) {
      const tint = this.host.col(s.owner);
      const cracked = s.crackedAt > 0;
      const gone = cracked ? Phaser.Math.Clamp((s.crackedAt + HEIST_BURSTS * BURST_GAP_MS + VAULT_LINGER_MS - now) / 500, 0, 1) : 1;
      // It drops in from above and settles.
      const fall = Phaser.Math.Clamp((now - s.bornAt) / 260, 0, 1);
      const y = s.y - (1 - fall * fall) * 220;
      if (!cracked) for (const c of s.cams) drawCameraCone(ground, tint, c.x, c.y, c.angle, CAM_HALF, CAM_RANGE, c.alert, t, fall);
      drawVault(world, tint, s.x, y, t, gone, {
        tier: s.tier, hp: Math.max(0, s.hp / s.maxHp), hitAgoMs: now - s.hitAt, spin: s.spin,
        open: cracked ? Phaser.Math.Easing.Back.Out(Phaser.Math.Clamp((now - s.crackedAt) / OPEN_SWING_MS, 0, 1)) : 0,
      });
      for (const c of s.cams) drawCamera(air, tint, c.x, c.y, cracked ? Math.PI / 2 : c.angle, cracked ? 0 : c.alert, now - c.shotAt, t, gone * fall);
    }
    for (const l of this.loot) {
      const k = Phaser.Math.Clamp((now - l.bornAt) / LOOT_FLIGHT_MS, 0, 1);
      drawLooseCash(k < 1 ? air : world, this.host.col(l.owner), Phaser.Math.Linear(l.fromX, l.x, k), Phaser.Math.Linear(l.fromY, l.y, k),
        k < 1 ? Math.sin(k * Math.PI) * 60 : 0, t, 1, !this.host.ghost(l.owner) && !this.host.hasRoom(l.owner));
    }
    for (const o of this.bolts) drawCameraBolt(air, this.host.col(o.owner), o.x, o.y, Math.atan2(o.vy, o.vx), t, 1);
  }
}
