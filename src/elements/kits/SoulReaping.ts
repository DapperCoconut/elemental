import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { ArmGesture, SoulColorFn, SoulFx, SoulTones } from './SoulVisuals';

/**
 * Soul's harvest: The Reaping (Q), Soul Drain (the Grave Mistake key once the Alpha is beaten) and
 * the soul fire a right-click beam leaves on the floor. SoulKit owns every body on the field and
 * the soul count; this file only decides what is reaped, drained and burned, and draws it.
 *
 * All three grow with `souls`, the count the lantern has always kept.
 */

type Owner = 'player' | 'npc';
const OWNERS: Owner[] = ['player', 'npc'];

// ── Q: The Reaping ───────────────────────────────────────────────────────
export const REAP_ID = 'soul-reaping';
const REAP_DAMAGE = 12;
const REAP_LIMIT = 0.2;
const REAP_LIMIT_STEP = 0.1;
/** Every soul collected raises the starting limit, up to a cap. */
const REAP_LIMIT_PER_SOUL = 0.005;
const REAP_LIMIT_SOUL_CAP = 0.2;
/** The strike on the enemy that a kill at 100% earns. */
const FINAL_DAMAGE = 40;
const FINAL_LIMIT = 0.15;
const FINAL_LIMIT_PER_SOUL = 0.0025;
const FINAL_LIMIT_SOUL_CAP = 0.1;
/** How far from the body the reaper lands. */
const REAP_STANDOFF = 36;
/** A bot waits this long between cuts, so its chain can be followed (and answered). */
const BOT_REAP_GAP_MS = 500;
/** Q+ Harvest of the Many: the blast round a reaped body. */
const HARVEST_RADIUS = 110;
const HARVEST_DAMAGE = 16;
const HARVEST_SOULS = 2;

// ── Soul Drain ───────────────────────────────────────────────────────────
export const DRAIN_COOLDOWN_MS = 12000;
const DRAIN_MS = 5000;
const DRAIN_TICK_MS = 500;
const DRAIN_RANGE = 360;
/** Get this far apart and the cord snaps. */
const DRAIN_BREAK = 480;
const DRAIN_DAMAGE = 4;
/** One of your own gives more, and what it gives comes to you. */
const DRAIN_OWN_DAMAGE = 7;
const DRAIN_OWN_HEAL = 1.5;
const DRAIN_AURA_RADIUS = 120;
const DRAIN_AURA_HEAL = 5;

// ── Right click: soul fire ───────────────────────────────────────────────
const FIRE_MS = 4000;
const FIRE_SPACING = 34;
export const FIRE_RADIUS = 20;
export const FIRE_TICK_MS = 500;
const FIRE_DAMAGE = 3;

/** One patch of soul fire. Public shape: `FloorHazards` reads these. */
export interface SoulFire {
  owner: Owner; x: number; y: number; radius: number; damage: number; until: number; seed: number;
}

interface Drain {
  target: Fighter;
  /** One of the drainer's own risen: the health goes to the drainer. */
  own: boolean;
  until: number;
  tick: number;
  t: number;
}

interface ReapState {
  chain: number;
  /** A body was executed at 100%: the next cast goes for the enemy. */
  final: boolean;
  lastAt: number;
  drain: Drain | null;
  drainedAt: number;
}

export interface ReapHooks {
  readonly scene: Phaser.Scene;
  readonly width: number;
  readonly height: number;
  readonly coop: boolean;
  /** This side has Soul live. */
  live(owner: Owner): boolean;
  fighter(owner: Owner): Fighter;
  fx(owner: Owner): SoulFx;
  tint(owner: Owner): SoulColorFn;
  tones(owner: Owner): SoulTones;
  pose(owner: Owner, gesture: ArmGesture, angle?: number): void;
  souls(owner: Owner): number;
  /** The damage bonus those souls are worth, ×1 to ×3. */
  soulMult(owner: Owner): number;
  /** Every summon on the field, whoever raised it. */
  bodies(owner: Owner): Fighter[];
  /** The bodies The Reaping goes for: the same, without the caster's own Amalgams. */
  prey(owner: Owner): Fighter[];
  isOwnBody(owner: Owner, f: Fighter): boolean;
  amalgams(owner: Owner): Fighter[];
  /** The enemies themselves. */
  foes(owner: Owner): Fighter[];
  /** Everything this side's soul fire can hurt. */
  hurtable(owner: Owner): Fighter[];
  /** A hit that collects the soul of whatever it kills. */
  strike(owner: Owner, target: Fighter, dmg: number, dot?: boolean): void;
  /** Souls a kill on this body pays (the Alpha is worth ten). */
  bounty(target: Fighter): number;
  collect(owner: Owner, x: number, y: number, n: number): void;
  harvest(owner: Owner): boolean;
  healBlocked(owner: Owner): boolean;
  relay(id: string): void;
  onReaped(owner: Owner): void;
}

const fresh = (): ReapState => ({ chain: 0, final: false, lastAt: -1e9, drain: null, drainedAt: -DRAIN_COOLDOWN_MS });
const alive = (f: Fighter | null | undefined): f is Fighter => !!f && f.active && f.hp > 0;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

export class SoulReaping {
  fires: SoulFire[] = [];
  private s: Record<Owner, ReapState> = { player: fresh(), npc: fresh() };
  private fireHitAt: Record<Owner, Map<Fighter, number>> = { player: new Map(), npc: new Map() };
  private floorGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  /** The peer drops a repeated id, so every relay carries a number of its own. */
  private relays = 0;

  constructor(private readonly h: ReapHooks) {}

  reset(): void {
    this.fires = [];
    this.s = { player: fresh(), npc: fresh() };
    this.fireHitAt = { player: new Map(), npc: new Map() };
    this.floorGfx?.destroy(); this.floorGfx = null;
    this.airGfx?.destroy(); this.airGfx = null;
    this.relays = 0;
  }

  update(time: number, delta: number): void {
    for (const o of OWNERS) {
      this.tickDrain(o, delta, time);
      const f = this.h.fighter(o);
      const s = this.s[o];
      f.soulReapLimit = this.h.live(o) && !s.final && s.chain > 0 ? Math.round(this.limit(o) * 100) : 0;
      f.soulReapFinal = this.h.live(o) && s.final;
    }
    this.tickFires(time);
    this.paint(time);
  }

  // ── The Reaping ────────────────────────────────────────────────────────

  /** The health fraction the next cut executes at. */
  limit(owner: Owner): number {
    const souls = Math.min(REAP_LIMIT_SOUL_CAP, this.h.souls(owner) * REAP_LIMIT_PER_SOUL);
    return Math.min(1, REAP_LIMIT + souls + this.s[owner].chain * REAP_LIMIT_STEP);
  }
  private finalLimit(owner: Owner): number {
    return FINAL_LIMIT + Math.min(FINAL_LIMIT_SOUL_CAP, this.h.souls(owner) * FINAL_LIMIT_PER_SOUL);
  }
  private reapDamage(owner: Owner): number { return Math.round(REAP_DAMAGE * this.h.soulMult(owner)); }
  /** Souls count half as much toward the final blow, so it tops out at double. */
  private finalDamage(owner: Owner): number { return Math.round(FINAL_DAMAGE * (1 + (this.h.soulMult(owner) - 1) / 2)); }

  private nearest(owner: Owner, list: Fighter[]): Fighter | null {
    const me = this.h.fighter(owner);
    let best: Fighter | null = null;
    for (const f of list) if (alive(f) && (!best || dist(me, f) < dist(me, best))) best = f;
    return best;
  }

  /** Who the next cast goes to. */
  private next(owner: Owner): Fighter | null {
    const bodies = this.h.bodies(owner);
    if (!this.s[owner].final) return this.nearest(owner, this.h.prey(owner));
    const foes = this.h.foes(owner);
    const real = foes.filter((f) => !bodies.includes(f));
    return this.nearest(owner, real.length ? real : foes);
  }

  private wouldExecute(owner: Owner, f: Fighter): boolean {
    return (f.hp - this.reapDamage(owner)) / Math.max(1, f.maxHp) <= this.limit(owner);
  }

  /**
   * Bot synergy: true when a cast now is a certain execution (which costs nothing) or the final
   * blow is ready. Side-effect free.
   */
  botReady(): boolean {
    const s = this.s.npc;
    if (!this.h.live('npc') || this.h.scene.time.now - s.lastAt < BOT_REAP_GAP_MS) return false;
    const t = this.next('npc');
    if (!t) return false;
    if (s.final) return true;
    return this.wouldExecute('npc', t);
  }

  reap(owner: Owner): void {
    const me = this.h.fighter(owner);
    // A peer's cast says nothing about what it hit; their relay does.
    if (me.netGhost) return;
    const s = this.s[owner];
    const target = this.next(owner);
    if (!target) { me.resetCooldown(REAP_ID); return; }
    s.lastAt = this.h.scene.time.now;
    const final = s.final;
    const x = target.x, y = target.y;
    const limit = final ? this.finalLimit(owner) : this.limit(owner);
    const bounty = this.h.bounty(target);
    this.step(owner, x, y);

    // A replica's health only changes when its own machine says so, so its loss is worked out here.
    const before = target.hp;
    this.h.strike(owner, target, final ? this.finalDamage(owner) : this.reapDamage(owner));
    const left = target.netGhost ? before - target.lastIncomingDamage : target.hp;
    const struckDead = !target.active || left <= 0;
    const executed = struckDead || left <= target.maxHp * limit;
    if (executed && !struckDead) target.takeDamage(Math.max(1, Math.ceil(left)), { pierce: true });
    this.cutFx(owner, x, y, executed, final);
    this.send(`soul-reap:${final ? 'f' : 'b'}${executed ? 'x' : ''}:${Math.round(x)}:${Math.round(y)}`);

    if (final) { s.final = false; s.chain = 0; return; }
    if (!executed) { s.chain = 0; return; }
    // The strike has already been paid for a body it killed outright; the Alpha pays for itself.
    const paid = bounty > 1 ? bounty : struckDead && !target.netGhost ? 1 : 0;
    const harvest = this.h.harvest(owner);
    this.h.collect(owner, x, y, bounty * (harvest ? HARVEST_SOULS : 1) - paid);
    this.h.onReaped(owner);
    if (limit >= 1) s.final = true; else s.chain++;
    me.resetCooldown(REAP_ID);
    if (harvest) this.harvestBlast(owner, x, y);
  }

  /** Out of one shadow and into the next, a pace short of the body. */
  private step(owner: Owner, x: number, y: number): void {
    const me = this.h.fighter(owner);
    const fx = this.h.fx(owner), tones = this.h.tones(owner);
    const a = Math.atan2(y - me.y, x - me.x);
    const nx = Phaser.Math.Clamp(x - Math.cos(a) * REAP_STANDOFF, 24, this.h.width - 24);
    const ny = Phaser.Math.Clamp(y - Math.sin(a) * REAP_STANDOFF, 24, this.h.height - 24);
    fx.wisps(me.x, me.y, 7, { speed: 90, size: 3, life: 460, rise: -30, depth: 6, tones });
    fx.tether(me.x, me.y, nx, ny, 260, 5, tones);
    if (!me.netGhost) (me.body as Phaser.Physics.Arcade.Body).reset(nx, ny);
    this.h.pose(owner, 'sweep', a);
  }

  private cutFx(owner: Owner, x: number, y: number, executed: boolean, final: boolean): void {
    const me = this.h.fighter(owner);
    const fx = this.h.fx(owner), tones = this.h.tones(owner);
    const size = final ? 1.7 : executed ? 1.2 : 0.9;
    fx.scythe(x, y, Math.atan2(y - me.y, x - me.x), 46 * size, final ? 420 : 320, 9, tones);
    if (executed) {
      fx.soulRise(x, y, final ? 130 : 74, final ? 1000 : 640, 7, tones);
      fx.ring(x, y, 8, 52 * size, tones.glow, 380, 4, 7);
      fx.stain(x, y, 24 * size, 1, tones);
    }
    if (final || (executed && owner === 'player')) this.h.scene.cameras.main.shake(final ? 260 : 90, final ? 0.009 : 0.003);
  }

  private harvestBlast(owner: Owner, x: number, y: number): void {
    const r = splashOf(this.h.fighter(owner), HARVEST_RADIUS);
    const tones = this.h.tones(owner);
    this.h.fx(owner).immolate(x, y, r * 0.75, { tones, wisps: 14, motes: 4, duration: 520 });
    this.h.fx(owner).ring(x, y, 14, r, tones.core, 460, 5, 6);
    const dmg = Math.round(HARVEST_DAMAGE * this.h.soulMult(owner));
    for (const t of this.h.hurtable(owner)) if (alive(t) && Math.hypot(t.x - x, t.y - y) <= r) this.h.strike(owner, t, dmg);
  }

  // ── Soul Drain ─────────────────────────────────────────────────────────

  drainRatio(time: number): number { return Phaser.Math.Clamp((time - this.s.player.drainedAt) / DRAIN_COOLDOWN_MS, 0, 1); }
  draining(owner: Owner): boolean { return !!this.s[owner].drain; }

  /** Take hold of whatever is nearest the cursor. Nothing in reach costs nothing. */
  startDrain(owner: Owner, tx: number, ty: number): void {
    const s = this.s[owner], now = this.h.scene.time.now;
    if (now - s.drainedAt < DRAIN_COOLDOWN_MS) return;
    const me = this.h.fighter(owner), at = { x: tx, y: ty };
    const inReach = [...new Set([...this.h.foes(owner), ...this.h.bodies(owner)])]
      .filter((f) => alive(f) && dist(me, f) <= DRAIN_RANGE)
      .sort((a, b) => dist(at, a) - dist(at, b));
    if (!inReach.length) return;
    this.attach(owner, inReach[0]);
    const t = inReach[0];
    this.send(`soul-drain:${this.h.bodies(owner).includes(t) ? 'b' : 'f'}:${Math.round(t.x)}:${Math.round(t.y)}`);
  }

  private attach(owner: Owner, target: Fighter): void {
    const now = this.h.scene.time.now, me = this.h.fighter(owner), tones = this.h.tones(owner);
    this.s[owner].drainedAt = now;
    this.s[owner].drain = { target, own: this.h.isOwnBody(owner, target), until: now + DRAIN_MS, tick: 0, t: 0 };
    this.h.pose(owner, 'punch', Math.atan2(target.y - me.y, target.x - me.x));
    this.h.fx(owner).ring(target.x, target.y, splashOf(me, DRAIN_AURA_RADIUS), 18, tones.glow, 420, 4, 7);
  }

  private tickDrain(owner: Owner, delta: number, time: number): void {
    const s = this.s[owner], d = s.drain;
    if (!d) return;
    const me = this.h.fighter(owner), t = d.target;
    // A tick of grace, so the tenth and last pull always lands.
    if (time >= d.until + 40 || !alive(me) || !alive(t) || dist(me, t) > DRAIN_BREAK) {
      s.drain = null;
      if (t.active) this.h.fx(owner).wisps(t.x, t.y, 5, { speed: 70, size: 2.6, life: 420, rise: -26, depth: 7, tones: this.h.tones(owner) });
      return;
    }
    d.t += delta / 1000;
    d.tick += delta;
    if (d.tick < DRAIN_TICK_MS) return;
    d.tick -= DRAIN_TICK_MS;
    const x = t.x, y = t.y, mult = this.h.soulMult(owner), before = t.hp;
    this.h.strike(owner, t, Math.round((d.own ? DRAIN_OWN_DAMAGE : DRAIN_DAMAGE) * mult), true);
    if (this.h.healBlocked(owner)) return;
    if (d.own) me.heal(Math.round(Math.max(0, before - Math.max(0, t.hp)) * DRAIN_OWN_HEAL));
    // The aura feeds this side's risen, never whoever is being drained.
    const r = splashOf(me, DRAIN_AURA_RADIUS), heal = Math.round(DRAIN_AURA_HEAL * mult);
    for (const a of this.h.amalgams(owner)) if (a !== t && alive(a) && Math.hypot(a.x - x, a.y - y) <= r) a.heal(heal);
  }

  // ── Soul fire ──────────────────────────────────────────────────────────

  /** A beam has gone by: the floor along it burns. */
  scorch(owner: Owner, x1: number, y1: number, x2: number, y2: number): void {
    const len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.floor(len / FIRE_SPACING));
    const until = this.h.scene.time.now + FIRE_MS, damage = Math.round(FIRE_DAMAGE * this.h.soulMult(owner));
    for (let i = 1; i <= n; i++) {
      const x = Phaser.Math.Linear(x1, x2, i / n), y = Phaser.Math.Linear(y1, y2, i / n);
      if (x < 0 || y < 0 || x > this.h.width || y > this.h.height) break;
      this.fires.push({ owner, x, y, radius: FIRE_RADIUS, damage, until, seed: Math.random() * 9 });
    }
  }

  private tickFires(time: number): void {
    if (!this.fires.length) return;
    this.fires = this.fires.filter((f) => time < f.until);
    for (const o of OWNERS) {
      const mine = this.fires.filter((f) => f.owner === o);
      if (!mine.length) continue;
      const hit = this.fireHitAt[o];
      for (const t of this.h.hurtable(o)) {
        if (!alive(t) || t.airborne || time < (hit.get(t) ?? 0)) continue;
        const f = mine.find((p) => Math.hypot(p.x - t.x, p.y - t.y) <= p.radius + 12);
        if (!f) continue;
        // One clock per body, so standing where two patches meet is no worse than standing in one.
        hit.set(t, time + FIRE_TICK_MS);
        this.h.strike(o, t, f.damage, true);
      }
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  private paint(time: number): void {
    const t = time / 1000;
    if (this.fires.length || this.floorGfx) {
      const g = this.floorGfx ??= this.h.scene.add.graphics().setDepth(2);
      g.clear();
      for (const f of this.fires) {
        SoulFx.drawSoulFire(g, this.h.tint(f.owner), this.h.tones(f.owner), f.x, f.y, f.radius, t + f.seed, Math.min(1, (f.until - time) / 900));
      }
    }
    const g = this.airGfx ??= this.h.scene.add.graphics().setDepth(7);
    g.clear();
    for (const o of OWNERS) {
      const d = this.s[o].drain;
      if (!d || !alive(d.target)) continue;
      const me = this.h.fighter(o);
      SoulFx.drawDrain(g, this.h.tint(o), this.h.tones(o), me.x, me.y, d.target.x, d.target.y,
        splashOf(me, DRAIN_AURA_RADIUS), d.t, Math.min(1, (d.until - time) / 400));
    }
    // Your own next cut, so the chain can be read before it is spent.
    const me = this.h.fighter('player');
    if (!this.h.live('player') || !alive(me) || me.getCooldownRatio(REAP_ID) < 1) return;
    const target = this.next('player');
    if (!target) return;
    const final = this.s.player.final;
    const limit = final ? this.finalLimit('player') : this.limit('player');
    const after = target.hp - (final ? this.finalDamage('player') : this.reapDamage('player'));
    SoulFx.drawReapMark(g, this.h.tint('player'), this.h.tones('player'), target.x, target.y, final ? 34 : 24,
      limit, target.hp / Math.max(1, target.maxHp), after / Math.max(1, target.maxHp) <= limit, t);
  }

  // ── Online ─────────────────────────────────────────────────────────────

  private send(id: string): void { this.h.relay(`${id}:${this.relays++}`); }

  /** What the peer's sim decided. Their bodies here are only near where they were over there. */
  replayNet(id: string): void {
    const [head, kind, rx, ry] = id.split(':');
    const x = this.h.coop ? Number(rx) : this.h.width - Number(rx), y = Number(ry);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const at = { x, y };
    const body = (head === 'soul-drain' ? this.h.bodies('npc') : this.h.prey('npc')).filter((f) => alive(f) && dist(f, at) <= 140).sort((a, b) => dist(a, at) - dist(b, at))[0];
    if (head === 'soul-drain') {
      const target = kind === 'b' ? body : this.h.foes('npc')[0];
      if (target) this.attach('npc', target);
      return;
    }
    const final = kind[0] === 'f', executed = kind.endsWith('x');
    this.step('npc', x, y);
    this.cutFx('npc', x, y, executed, final);
    if (final) return;
    if (!executed) { if (body) this.h.strike('npc', body, this.reapDamage('npc')); return; }
    if (body) body.takeDamage(body.hp + 9999, { pierce: true });
    const harvest = this.h.harvest('npc');
    this.h.collect('npc', x, y, harvest ? HARVEST_SOULS : 1);
    if (harvest) this.harvestBlast('npc', x, y);
  }
}
