import Phaser from 'phaser';
import { DamageOpts, Fighter } from '../../entities/Fighter';
import {
  CharmCondition, CharmEffect, CharmLiveStats, CharmPower, CharmStats, CLOSE_PX, FAR_PX, FOE_HIGH_HP, FOE_LOW_HP, HIGH_HP, HURT_MS, LOW_HP, mergeCharms,
  OPENING_MS, ULT_MS,
} from '../../data/charms/CharmTypes';

/**
 * Makes one fighter's stat effects real for one match, in every arena mode: the crest's charms, and everything
 * else written as a `CharmEffect` (mutations, Legends boons and gear). The arena keeps one for each duellist.
 * `player` below is whoever wears it, on either side.
 *
 * Everything that touches a hit goes through `Fighter.charmHit`, the one place all damage passes — not through
 * `cardOutgoingDamageMult`, which only shared projectiles read — so "+15% damage" is true of a punch, a beam and
 * a burn alike. Online it needs no messages: our hits are resolved here against the replica, and hits on us are
 * softened here when they land.
 */

export interface CharmsArenaApi {
  /** Which duellist wears this. */
  readonly side: 'player' | 'npc';
  readonly player: Fighter;
  /** Everyone the wearer is fighting right now. */
  readonly enemies: Fighter[];
  /** Multiplies the wearer's walking speed for the rest of the match. */
  applySpeedMult(f: number): void;
}

/** The kits live in this match. A hit is raised by its attacker's kit first, then softened by its victim's. */
const worn: CharmsKit[] = [];

function hook(): void {
  Fighter.charmHit = worn.length === 0 ? null : (victim, amount, opts) => {
    for (const k of worn) if (amount > 0 && !k.wornBy(victim)) amount = k.onHit(victim, amount, opts);
    for (const k of worn) if (amount > 0 && k.wornBy(victim)) amount = k.onHit(victim, amount, opts);
    return amount;
  };
  Fighter.charmHeal = worn.length === 0 ? null : (f, healed, wasted) => {
    for (const k of worn) if (k.wornBy(f)) k.onHealed(healed, wasted);
  };
}

/** Scene shutdown: nobody's stats outlive the match. */
export function releaseCharms(): void { worn.length = 0; hook(); }

const MAX_DODGE = 60;
const STILL_MS = 500;
const REFLECT_REACH = 320;
/** A heal this big sets off the charms that answer to healing; a regeneration tick does not. */
const REAL_HEAL = 4;
const HEAVY = 25;
/** Many abilities list next to no cooldown and time themselves, so a repeat of the same one inside this counts once. */
const RECAST_MS = 1000;

interface Burn { foe: Fighter; left: number; perMs: number; bank: number; nextAt: number }

const freshRun = () => ({
  /** Hits: how many, how many in a row, and when the last one landed. */
  hits: 0, streak: 0, lastHitAt: 0, dealt: 0,
  nextHit: 0, castHit: false, casts: new Set<string>(), castAt: new Map<string, number>(), travelled: 0, igniteAt: 0,
  taken: 0, lastWasTick: false, rang: 0, burnBackAt: 0, hurtCdrAt: 0, dotCdrAt: 0,
  dodgeAt: 0, plateAt: 0, beeAt: 3000, clockAt: 10_000, growAt: 10_000, grown: 0, thornsAt: 0,
  healFastUntil: 0, healHardUntil: 0,
  heads: 2, headArmed: true, rewound: false, defied: false,
  /** Being won back by Mending: `left` HP at `perMs`. */
  recover: { left: 0, perMs: 0, bank: 0 },
  /** HP lost lately, for Rewind. */
  losses: [] as { at: number; n: number }[],
  regrow: 0, movingFor: 0,
  /** What was cast since the last frame, dealt with once the cast has finished. */
  cast: [] as { id: string; ult: boolean }[],
  /** Extra strikes owed, thrown on the next frame so no hit happens inside another. */
  strikes: [] as { foe: Fighter; n: number }[],
  burns: [] as Burn[],
});

export class CharmsKit {
  private on = false;
  private stats: CharmStats = {};
  private when: Partial<Record<CharmCondition, CharmLiveStats>> = {};
  private elapsed = 0;
  private hurtAt = -Infinity;
  private ultAt = -Infinity;
  private movedAt = 0;
  private lastX = 0;
  private lastY = 0;
  private speedApplied = 1;
  private regenBank = 0;
  private stealBank = 0;
  private echoing = false;
  /** Fractions of a point owed by damage-over-time ticks, so a 1-damage tick still gets its third. */
  private dotCarry = new WeakMap<Fighter, number>();
  private stamped = new WeakSet<Fighter>();
  private pow: Partial<Record<CharmPower, number>> = {};
  private run = freshRun();
  /** When each foe last took a tick of ours, and where it was last seen to move. */
  private ticked = new WeakMap<Fighter, number>();
  private foeMoves = new WeakMap<Fighter, { x: number; y: number; at: number }>();

  /** Stats something else is granting this instant (a mutation's rage, a wind at the back). Written by `MutationKit`. */
  readonly extra: CharmLiveStats = {};
  /** Multiplies hits by who they land on (a Slayer Potion). Set after `reset`, which clears it. */
  foeMult: ((victim: Fighter) => number) | null = null;

  constructor(private api: CharmsArenaApi) {}

  wornBy(f: Fighter): boolean { return f === this.api.player; }

  /** Match start, after the fighters exist and before the first frame. */
  /** `live`: keep running with nothing worn, because `extra` may be written during the match. */
  reset(effects: CharmEffect[], live = false): void {
    const at = worn.indexOf(this);
    if (at >= 0) worn.splice(at, 1);
    hook();
    for (const k of Object.keys(this.extra) as (keyof CharmLiveStats)[]) delete this.extra[k];
    this.foeMult = null;
    const m = mergeCharms(effects);
    this.stats = m.stats;
    this.when = m.when;
    this.pow = m.powers;
    this.run = freshRun();
    this.ticked = new WeakMap();
    this.foeMoves = new WeakMap();
    this.on = effects.length > 0 || live;
    this.elapsed = 0;
    this.hurtAt = this.ultAt = -Infinity;
    this.movedAt = 0;
    this.speedApplied = 1;
    this.regenBank = this.stealBank = 0;
    this.echoing = false;
    this.dotCarry = new WeakMap();
    this.stamped = new WeakSet();
    if (!this.on) return;

    const { player } = this.api;
    this.lastX = player.x; this.lastY = player.y;
    const s = this.stats;
    if (s.maxHp) player.setMaxHp(Math.max(10, player.maxHp + s.maxHp));
    if (s.shieldHp) player.shieldHp += s.shieldHp;
    if (s.shieldCharges) player.shieldCharges += s.shieldCharges;
    if (s.heal) player.healBoost *= 1 + s.heal / 100;
    if (s.splash) player.splashRadiusMult *= 1 + s.splash / 100;
    if (s.cdr) player.cooldownMult *= Math.max(0.4, 1 - s.cdr / 100);
    if (s.ultCost) player.ultimateCooldownMult *= Math.max(0.4, 1 - s.ultCost / 100);
    if (s.ultStart) {
      const q = player.element.abilities.find((a) => player.isChargedUltimate(a));
      if (q) player.ultCharge = Math.max(player.ultCharge, player.ultCost(q) * Math.min(1, s.ultStart / 100));
    }

    worn.push(this);
    hook();
    const prevHurt = player.onDamaged;
    player.onDamaged = (amount) => {
      prevHurt?.(amount);
      if (!this.on || amount <= 0) return;
      this.hurtAt = this.elapsed;
      // Nobody can be hurt for more than they have: what answers a blow never counts the overkill.
      amount = Math.min(amount, player.maxHp);
      // However much of it is piled on, a blow never sends back more than most of itself.
      if (s.reflect) this.reflect(amount * Math.min(75, s.reflect) / 100);
      this.onHurt(amount);
    };
    player.on('cast', (id: string) => {
      const a = player.element.abilities.find((x) => x.id === id);
      if (!a) return;
      const ult = player.isChargedUltimate(a);
      if (ult) this.ultAt = this.elapsed;
      if (a.displayKey === 'Click' || this.elapsed - (this.run.castAt.get(id) ?? -Infinity) < RECAST_MS) return;
      this.run.castAt.set(id, this.elapsed);
      this.run.cast.push({ id, ult });
    });
    this.applySpeed();
  }

  private holds(c: CharmCondition, foe: Fighter | null): boolean {
    const p = this.api.player;
    const hp = p.hp / Math.max(1, p.maxHp);
    switch (c) {
      case 'low': return hp < LOW_HP;
      case 'high': return hp > HIGH_HP;
      case 'opening': return this.elapsed < OPENING_MS;
      case 'hurt': return this.elapsed - this.hurtAt < HURT_MS;
      case 'ult': return this.elapsed - this.ultAt < ULT_MS;
      case 'still': return this.elapsed - this.movedAt >= STILL_MS;
      case 'moving': return this.elapsed - this.movedAt < STILL_MS && this.elapsed > 0;
      case 'close': return !!foe && Phaser.Math.Distance.Between(p.x, p.y, foe.x, foe.y) <= CLOSE_PX;
      case 'far': return !!foe && Phaser.Math.Distance.Between(p.x, p.y, foe.x, foe.y) >= FAR_PX;
      case 'foeHigh': return !!foe && foe.hp / Math.max(1, foe.maxHp) > FOE_HIGH_HP;
      case 'foeLow': return !!foe && foe.hp / Math.max(1, foe.maxHp) < FOE_LOW_HP;
    }
  }

  /** A stat right now: what is always on, plus every condition that holds against `foe` (default: the nearest). */
  private live(k: keyof CharmLiveStats, foe: Fighter | null = this.nearest()): number {
    let v = (this.stats[k] ?? 0) + (this.extra[k] ?? 0);
    for (const c of Object.keys(this.when) as CharmCondition[]) {
      const n = this.when[c]![k];
      if (n && this.holds(c, foe)) v += n;
    }
    return v + this.livePower(k, foe);
  }

  /** What the one-off powers add to a stat right now. */
  private livePower(k: keyof CharmLiveStats, foe: Fighter | null): number {
    const w = this.pow, r = this.run, t = this.elapsed, p = this.api.player;
    let v = 0;
    const boon = w.boon ? Math.floor(t / 10_000) % 3 : -1;
    if (k === 'speed') {
      if (w.tide && t % 9000 < 3000) v += w.tide;
      if (w.ramp) v += Math.min(w.ramp, Math.floor(t / 2000));
      if (w.missingSpeed) v += Math.round(w.missingSpeed * (1 - Math.min(1, p.hp / Math.max(1, p.maxHp))));
      if (w.healSpeed && t < r.healFastUntil) v += w.healSpeed;
      if (boon === 2) v += w.boon!;
    } else if (k === 'regen') {
      if (w.quietRegen && t - this.hurtAt >= 4000 && t >= 4000) v += w.quietRegen;
    } else if (k === 'armor') {
      if (w.shieldArmor && p.shieldHp > 0) v += w.shieldArmor;
      if (w.harden) v += Math.min(w.harden, Math.floor(t / 4000));
      if (w.brace && t - this.hurtAt < 2000) v += w.brace;
      if (boon === 1) v += w.boon!;
    } else if (k === 'damage') {
      if (w.shieldDamage && p.shieldHp > 0) v += w.shieldDamage;
      if (w.healDamage && t < r.healHardUntil) v += w.healDamage;
      if (w.crescendo) v += Math.min(w.crescendo, r.streak * 2);
      if (w.war) v += Math.min(w.war, Math.floor(t / 5000) * 2);
      if (w.greed) v += Math.min(w.greed, Math.floor(r.dealt / 60));
      if (w.momentum) v += w.momentum * Math.min(1, r.movingFor / 4000);
      if (w.polarity && t % 10_000 < 5000) v += w.polarity;
      if (w.ultPower) v += w.ultPower * this.ultShare();
      if (boon === 0) v += w.boon!;
      if (foe) {
        const share = Math.max(0, Math.min(1, foe.hp / Math.max(1, foe.maxHp)));
        if (w.verdict) v += w.verdict * (1 - share);
        if (w.bully && p.hp > foe.hp) v += w.bully;
        if (w.stillFoe && t - (this.foeMoves.get(foe)?.at ?? t) >= STILL_MS) v += w.stillFoe;
        if (w.vsDot && t - (this.ticked.get(foe) ?? -Infinity) < 2000) v += w.vsDot;
      }
    }
    return v;
  }

  private ult() { const p = this.api.player; return p.element.abilities.find((a) => p.isChargedUltimate(a)); }

  private ultShare(): number {
    const q = this.ult(), p = this.api.player;
    return q ? Math.min(1, p.ultCharge / Math.max(1, p.ultCost(q))) : 0;
  }

  /** `pct` of the ultimate, whatever this element's costs. */
  private chargeUlt(pct: number): void {
    const q = this.ult();
    if (q) this.api.player.addUltCharge(this.api.player.ultCost(q) * pct / 100);
  }

  /** Time off every cooldown but the ultimate's (which has charms of its own) and `except`. */
  private cutCooldowns(ms: number, except?: string): void {
    const p = this.api.player;
    for (const a of p.element.abilities) if (a.id !== except && !p.isChargedUltimate(a)) p.reduceCooldown(a.id, ms);
  }

  private raiseShield(n: number, cap: number): void {
    const p = this.api.player;
    if (p.shieldHp < cap) p.shieldHp = Math.min(cap, p.shieldHp + n);
  }

  /** Damage of a charm's own: nothing on it is boosted, and it sets nothing else off. */
  private strike(foe: Fighter | null, n: number): void {
    if (!foe || !foe.active || foe.hp <= 0 || n <= 0) return;
    foe.lastDamageOwner = this.api.side;
    this.echoing = true;
    try { Fighter.dealEffect(foe, Math.max(1, Math.round(n))); } finally { this.echoing = false; }
  }

  /** Damage over time of a charm's own. A real one: charms that improve burns improve it. */
  private burn(foe: Fighter | null, total: number, ms: number): void {
    if (!foe || !foe.active || total <= 0) return;
    const per = total / ms;
    ms *= foe.statusDurMult;
    // One fire to a body: what is left of the old one is folded into the new.
    const b = this.run.burns.find((x) => x.foe === foe);
    if (!b) { this.run.burns.push({ foe, left: ms, perMs: per, bank: 0, nextAt: this.elapsed + 500 }); return; }
    const owed = b.perMs * b.left + per * ms;
    b.left = Math.max(b.left, ms);
    b.perMs = owed / b.left;
  }

  /** The bonus on this one hit, in %; moves every charm that counts hits. */
  private hitBonus(victim: Fighter, amount: number): number {
    const w = this.pow, r = this.run, t = this.elapsed;
    let v = r.nextHit;
    r.nextHit = 0;
    r.hits++;
    if (w.castHit && r.castHit) { v += w.castHit; r.castHit = false; }
    if (w.travel && r.travelled >= 400) { v += w.travel; r.travelled = 0; }
    if (w.nth && r.hits % 5 === 0) v += w.nth;
    if (w.rapid && r.hits > 1 && t - r.lastHitAt < 1000) v += w.rapid;
    if (w.heavy && amount >= HEAVY) v += w.heavy;
    if (w.gamble) v += -20 + Math.random() * (w.gamble + 20);
    if (w.fate && Math.random() * 100 < w.fate) v += 200;
    if (w.ambush && t - r.lastHitAt >= 3000) { v += w.ambush; victim.addIncomingCrit(1, 2 + (this.stats.critDmg ?? 0) / 100); }
    return v;
  }

  /** What a hit of `n` sets off. */
  private afterHit(victim: Fighter, n: number): void {
    if (Fighter.effectHit) return;
    const w = this.pow, r = this.run, t = this.elapsed;
    r.streak++;
    r.lastHitAt = t;
    if (w.nthHeal && r.hits % 8 === 0) this.api.player.heal(w.nthHeal);
    if (w.halflife) r.strikes.push({ foe: victim, n: Math.min(w.halflife, victim.hp * 0.02) });
    if (w.echo && Math.random() * 100 < w.echo) r.strikes.push({ foe: victim, n: n * 0.5 });
    if (w.bleed) this.burn(victim, n * w.bleed / 100, 3000);
    if (w.ignite && t >= r.igniteAt) { r.igniteAt = t + 5000; this.burn(victim, w.ignite, 3000); }
  }

  /** The wearer was really hurt for `amount`. (`hurtAt` is already now.) */
  private onHurt(amount: number): void {
    const w = this.pow, r = this.run, t = this.elapsed, p = this.api.player;
    r.streak = 0;
    r.taken++;
    if (w.recover) { r.recover.left += amount * w.recover / 100; r.recover.perMs = r.recover.left / 4000; }
    if (w.rewind && !r.rewound) r.losses.push({ at: t, n: amount });
    if (w.hurtUlt) p.addUltCharge(amount * w.hurtUlt / 100);
    if (w.hurtCdr && t >= r.hurtCdrAt) { r.hurtCdrAt = t + 500; this.cutCooldowns(w.hurtCdr * 1000); }
    if (w.third && r.taken % 3 === 0) this.reflect(amount * w.third / 100, Infinity);
    if (w.farReflect) {
      const foe = this.nearest();
      if (foe && this.holds('far', foe)) this.reflect(amount * w.farReflect / 100, Infinity);
    }
    if (w.resonance && !Fighter.effectHit) {
      r.rang += amount;
      const rings = Math.floor(r.rang / 60);
      r.rang -= rings * 60;
      const foe = this.nearest();
      if (rings > 0 && foe) r.strikes.push({ foe, n: rings * w.resonance });
    }
    // Not off a burn of theirs, or two bodies with this would keep each other alight for good.
    if (w.burnBack && !r.lastWasTick && t >= r.burnBackAt) { r.burnBackAt = t + 1000; this.burn(this.nearest(), w.burnBack, 3000); }
  }

  onHealed(healed: number, wasted: number): void {
    const w = this.pow, r = this.run;
    if (w.overheal && wasted > 0) this.raiseShield(wasted, w.overheal);
    if (healed <= 0) return;
    if (w.healUlt) this.chargeUlt(healed * w.healUlt / 10);
    if (healed >= REAL_HEAL) { r.healFastUntil = this.elapsed + 2000; r.healHardUntil = this.elapsed + 3000; }
  }

  private onCast(id: string, ult: boolean): void {
    const w = this.pow, r = this.run, p = this.api.player;
    if (w.castHeal) p.heal(w.castHeal);
    if (w.castShield) this.raiseShield(w.castShield, 30);
    if (w.castChain) this.cutCooldowns(w.castChain * 1000, id);
    if (w.castHit) r.castHit = true;
    if (w.castZap) this.strike(this.nearest(), w.castZap);
    if (w.palette) {
      r.casts.add(id);
      if (r.casts.size >= 3) { r.casts.clear(); r.nextHit = w.palette; }
    }
    if (!ult) {
      if (w.freeCast && Math.random() * 100 < w.freeCast) p.resetCooldown(id);
      return;
    }
    if (w.ultHeal) p.heal(w.ultHeal);
    if (w.ultRefund) this.chargeUlt(w.ultRefund);
    if (w.ultReset) this.cutCooldowns(w.ultReset * 1000);
    if (w.fallout) this.burn(this.nearest(), w.fallout, 6000);
  }

  /** Every power that runs on a clock. */
  private tickPowers(dt: number, moved: number): void {
    const w = this.pow, r = this.run, t = this.elapsed, p = this.api.player;
    for (const c of r.cast.splice(0)) this.onCast(c.id, c.ult);
    for (const s of r.strikes.splice(0)) this.strike(s.foe, s.n);

    r.travelled += Math.min(moved, 60);
    r.movingFor = t - this.movedAt < STILL_MS ? r.movingFor + dt : 0;
    if (w.stillFoe) for (const f of this.api.enemies) {
      const m = this.foeMoves.get(f);
      if (!m || Math.abs(f.x - m.x) + Math.abs(f.y - m.y) > 0.6) this.foeMoves.set(f, { x: f.x, y: f.y, at: t });
    }

    for (let i = r.burns.length - 1; i >= 0; i--) {
      const b = r.burns[i];
      const step = Math.min(dt, b.left);
      b.left -= step; b.bank += b.perMs * step;
      if (!b.foe.active || b.foe.hp <= 0 || !this.api.enemies.includes(b.foe)) { r.burns.splice(i, 1); continue; }
      if (t < b.nextAt && b.left > 0) continue;
      b.nextAt = t + 500;
      // The kit's own carry in `onHit` keeps the fractions.
      if (b.bank > 0) { b.foe.lastDamageOwner = this.api.side; Fighter.dealEffect(b.foe, b.bank, { dot: true }); b.bank = 0; }
      if (b.left <= 0) r.burns.splice(i, 1);
    }

    if (w.bees && t >= r.beeAt) { r.beeAt = t + 3000; this.strike(this.nearest(), w.bees); }
    if (w.thorns && t >= r.thornsAt) {
      r.thornsAt = t + 1000;
      for (const f of [...this.api.enemies]) if (this.holds('close', f)) this.strike(f, w.thorns);
    }
    if (w.ultTrickle) this.chargeUlt(w.ultTrickle * dt / 1000);
    if (w.moveCdr && this.holds('moving', null)) this.cutCooldowns(dt * w.moveCdr / 100);
    if (w.ultCdr && this.holds('ult', null)) this.cutCooldowns(dt * w.ultCdr / 100);
    if (w.clock && t >= r.clockAt) { r.clockAt = t + 10_000; this.cutCooldowns(w.clock * 1000); }

    if (!p.active || p.hp <= 0) return;
    if (w.plate) {
      if (p.shieldCharges > 0) r.plateAt = Math.max(r.plateAt, t + w.plate * 1000);
      else if (t >= r.plateAt) { p.shieldCharges = 1; r.plateAt = t + w.plate * 1000; }
    }
    if (w.stillShield && this.holds('still', null)) this.raiseShield(6 * dt / 1000, w.stillShield);
    if (w.shieldRegrow && t - this.hurtAt >= 4000) this.raiseShield(5 * dt / 1000, w.shieldRegrow);
    if (w.grow && r.grown < w.grow && t >= r.growAt) {
      r.growAt = t + 10_000;
      const n = Math.min(5, w.grow - r.grown);
      r.grown += n;
      p.raiseMaxHp(n);
    }
    const m = r.recover;
    if (m.left > 0) {
      const got = Math.min(m.left, m.perMs * dt);
      m.left -= got; m.bank += got;
      m.bank -= this.healWhole(m.bank);
    }
    const share = p.hp / Math.max(1, p.maxHp);
    if (w.secondHead) {
      if (share >= 0.4) r.headArmed = true;
      else if (r.headArmed && r.heads > 0) { r.heads--; r.headArmed = false; p.heal(w.secondHead); }
    }
    if (w.rewind && !r.rewound) {
      while (r.losses.length && t - r.losses[0].at > 4000) r.losses.shift();
      if (share < 0.25 && r.losses.length) {
        r.rewound = true;
        p.heal(Math.round(r.losses.reduce((n, l) => n + l.n, 0) * w.rewind / 100));
      }
    }
    // Some kits hold this slot for a form of their own, and go first; it is ours whenever it is free.
    if (w.cheatDeath && !r.defied && !p.deathDefier) p.deathDefier = this.defy;
  }

  private readonly defy = (): boolean => {
    const p = this.api.player;
    if (p.deathDefier === this.defy) p.deathDefier = null;
    if (!this.pow.cheatDeath || this.run.defied) return false;
    this.run.defied = true;
    p.hp = this.pow.cheatDeath;
    return true;
  };

  /** A hit on us that a charm turned aside. */
  private dodged(): number {
    if (this.pow.dodgeHeal) this.api.player.heal(this.pow.dodgeHeal);
    return 0;
  }

  private nearest(reach = Infinity): Fighter | null {
    const p = this.api.player;
    let best: Fighter | null = null, bd = reach;
    for (const f of this.api.enemies) {
      if (!f.active || f.hp <= 0) continue;
      const d = Phaser.Math.Distance.Between(p.x, p.y, f.x, f.y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  /** Any hit in the match, before the victim's own mitigation. Returns what it should be instead. */
  onHit(victim: Fighter, amount: number, opts?: DamageOpts): number {
    if (!this.on || opts?.selfInflicted) return amount;
    if (victim === this.api.player) {
      this.run.lastWasTick = !!(opts?.dot || opts?.fireDot);
      if (!opts?.trueDamage) {
        const w = this.pow, r = this.run, tick = !!(opts?.dot || opts?.fireDot);
        if (Math.random() * 100 < Math.min(MAX_DODGE, this.live('dodge'))) return this.dodged();
        if (w.sureDodge && !tick && this.elapsed >= r.dodgeAt) { r.dodgeAt = this.elapsed + w.sureDodge * 1000; return this.dodged(); }
        if (w.luckyHeal && !tick && Math.random() * 100 < w.luckyHeal) { this.api.player.heal(10); return 0; }
        const armor = this.live('armor') + (w.bigHit && amount >= HEAVY ? w.bigHit : 0);
        const less = w.flat && !tick ? w.flat : 0;
        if (armor || less) return Math.max(1, Math.round(amount * Math.max(0.25, 1 - armor / 100)) - less);
      }
      return amount;
    }
    if (this.echoing || opts?.netApplied || (this.api.side === 'player' && victim.lastDamageOwner === 'npc') || !this.api.enemies.includes(victim)) return amount;
    const dot = !!(opts?.dot || opts?.fireDot);
    let mult = (1 + this.live('damage', victim) / 100) * (this.foeMult?.(victim) ?? 1);
    if (dot) {
      const w = this.pow, r = this.run, t = this.elapsed;
      this.ticked.set(victim, t);
      mult *= 1 + (this.stats.dotDmg ?? 0) / 100;
      if (w.dotLow && victim.hp < victim.maxHp / 2) mult *= 1 + w.dotLow / 100;
      if (w.dotCrit && Math.random() * 100 < w.dotCrit) mult *= 2;
      if (w.dotCdr && t >= r.dotCdrAt) { r.dotCdrAt = t + 250; this.cutCooldowns(w.dotCdr * 1000); }
      const owed = amount * mult + (this.dotCarry.get(victim) ?? 0);
      const whole = Math.floor(owed + 1e-6);
      this.dotCarry.set(victim, owed - whole);
      if (w.dotSteal && whole > 0) { this.stealBank += whole * w.dotSteal / 100; this.stealBank -= this.healWhole(this.stealBank); }
      return whole;
    }
    const crit = this.live('crit', victim);
    if (crit > 0) victim.addIncomingCrit(crit / 100, 2 + (this.stats.critDmg ?? 0) / 100);
    mult += this.hitBonus(victim, amount) / 100;
    // A beam that deals less than a point a frame keeps its fraction; rounding would lose it or triple it.
    const out = amount < 1 || mult === 1 ? amount * mult : Math.round(amount * mult);
    this.afterHit(victim, out);
    return out;
  }

  /** The wearer's damage landed (after mitigation). Fed by ArenaScene's ultimate-charge credit. */
  onDealt(victim: Fighter, amount: number): void {
    if (!this.on || amount <= 0) return;
    this.run.dealt += amount;
    const steal = this.live('lifesteal', victim);
    if (steal <= 0) return;
    this.stealBank += amount * steal / 100;
    this.stealBank -= this.healWhole(this.stealBank);
  }

  private healWhole(bank: number): number {
    const p = this.api.player, whole = Math.floor(bank);
    if (whole >= 1 && p.active && p.hp > 0) p.heal(whole);
    return whole;
  }

  private reflect(amount: number, reach = REFLECT_REACH): void {
    const foe = this.nearest(reach) ?? (this.api.enemies.length === 1 ? this.nearest() : null);
    if (!foe || this.echoing || Fighter.effectHit) return;
    this.echoing = true;
    try { Fighter.dealEffect(foe, Math.max(1, Math.round(amount))); } finally { this.echoing = false; }
  }

  private applySpeed(): void {
    const want = Math.max(0.5, 1 + this.live('speed') / 100);
    if (want === this.speedApplied) return;
    this.api.applySpeedMult(want / this.speedApplied);
    this.speedApplied = want;
  }

  update(dt: number): void {
    if (!this.on) return;
    const { player } = this.api;
    this.elapsed += dt;
    const moved = Math.abs(player.x - this.lastX) + Math.abs(player.y - this.lastY);
    if (moved > 0.6) this.movedAt = this.elapsed;
    this.lastX = player.x; this.lastY = player.y;
    if (this.stats.dotDur) {
      for (const f of this.api.enemies) {
        if (this.stamped.has(f)) continue;
        this.stamped.add(f);
        f.statusDurMult *= 1 + this.stats.dotDur / 100;
      }
    }
    this.tickPowers(dt, moved);
    this.applySpeed();
    const regen = this.live('regen');
    if (regen !== 0 && player.active && player.hp > 0) {
      this.regenBank += regen * dt / 1000;
      this.regenBank -= this.healWhole(this.regenBank);
      // A relic that burns its wearer: more taken than given back.
      if (this.regenBank <= -1) { const n = Math.floor(-this.regenBank); this.regenBank += n; player.applySelfDamage(n); }
    }
  }
}
