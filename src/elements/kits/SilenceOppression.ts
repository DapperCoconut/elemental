import type { Fighter } from '../../entities/Fighter';
import type { Owner } from './KitModule';

const KEYS = ['E', 'R', 'F', 'Q'] as const;
type Key = (typeof KEYS)[number];
type Levels = Record<Key, number>;

/** A ready ability keeps its colour this long, then takes this long to lose all of it. */
const GRACE_MS = 2000;
const DRAIN_MS = 12000;
/** At its whitest: this much less damage from its next use, and this much more cooldown after it. */
const DMG_LOSS = 0.4;
const CD_GAIN = 0.6;
/** What a used ability deals counts as its own for this long. */
const USE_MS = 2500;
/** Somebody with no abilities of their own (a husk, a companion) just gets slowly weaker, to this. */
const PLAIN_LOSS = 0.25;
const TELL_MS = 400;

const none = (): Levels => ({ E: 0, R: 0, F: 0, Q: 0 });

interface Side { idle: Levels; level: Levels; weak: number; weakUntil: number; foe: Fighter | null; hook: ((id: string) => void) | null; toldAt: number; told: string }
const makeSide = (): Side => ({ idle: none(), level: none(), weak: 1, weakUntil: 0, foe: null, hook: null, toldAt: 0, told: '' });

export interface OppressionHost {
  now(): number;
  fighter(owner: Owner): Fighter;
  bars(): { abilityId: string; drain?: number }[];
  /** Online: tell the Silence user's machine how far the abilities here have gone. */
  tell(msg: string): void;
  felt(owner: Owner, foe: Fighter, level: number): void;
}

/**
 * Oppression (mastery passive): an enemy's ability that is ready and goes unused loses its colour; its next use then
 * does less and takes longer to come back. Run on the machine that owns the victim, which is the one that knows
 * their cooldowns and resolves their hits.
 */
export class SilenceOppression {
  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private plain = new Map<Fighter, number>();

  constructor(private host: OppressionHost) {}

  /** How white each of the foe's abilities has gone, 0…1. */
  levels(owner: Owner): Levels { return this.sides[owner].level; }

  reset(): void {
    for (const o of ['player', 'npc'] as Owner[]) this.drop(o);
    for (const f of this.plain.keys()) f.muteOutgoingMult = 1;
    this.plain.clear();
  }

  drop(owner: Owner): void {
    const s = this.sides[owner];
    if (s.foe && s.hook) s.foe.off('cast', s.hook);
    const me = this.host.fighter(owner) as Fighter | null;
    if (me && s.foe) me.muteIncomingMult = 1;
    if (owner === 'npc' && s.foe) for (const b of this.host.bars()) b.drain = 0;
    this.sides[owner] = makeSide();
  }

  /** Online, on the Silence user's own machine: what the victim's says. */
  hear(owner: Owner, v: number[]): void { KEYS.forEach((k, i) => { this.sides[owner].level[k] = Math.max(0, Math.min(1, v[i] || 0)); }); }

  private keyOf(f: Fighter, id: string): Key | null {
    const k = f.element.abilities.find((a) => a.id === id)?.displayKey as Key | undefined;
    return k && KEYS.includes(k) ? k : null;
  }

  tick(owner: Owner, foe: Fighter | null, delta: number): void {
    const s = this.sides[owner], now = this.host.now();
    if (!foe) { if (s.foe) this.drop(owner); return; }
    if (s.foe !== foe) {
      this.drop(owner);
      const fresh = this.sides[owner];
      fresh.foe = foe;
      if (!foe.netGhost) { fresh.hook = (id) => this.used(owner, foe, id); foe.on('cast', fresh.hook); }
      return;
    }
    if (foe.netGhost) return;
    for (const k of KEYS) {
      const a = foe.element.abilities.find((x) => x.displayKey === k);
      s.idle[k] = a && foe.getCooldownRatio(a.id) >= 1 ? s.idle[k] + delta : 0;
      s.level[k] = Math.max(0, Math.min(1, (s.idle[k] - GRACE_MS) / DRAIN_MS));
    }
    this.host.fighter(owner).muteIncomingMult = now < s.weakUntil ? s.weak : 1;
    if (owner !== 'npc') return;
    // Our own tray goes white with it.
    for (const b of this.host.bars()) { const k = this.keyOf(foe, b.abilityId); b.drain = k ? s.level[k] : 0; }
    const msg = `mte-op:${KEYS.map((k) => s.level[k].toFixed(1)).join(':')}`;
    if (now - s.toldAt > TELL_MS && msg !== s.told) { s.toldAt = now; s.told = msg; this.host.tell(msg); }
  }

  private used(owner: Owner, foe: Fighter, id: string): void {
    const s = this.sides[owner], k = this.keyOf(foe, id);
    if (!k) return;
    const lv = s.level[k];
    s.idle[k] = 0;
    s.level[k] = 0;
    if (lv <= 0) return;
    s.weak = 1 - DMG_LOSS * lv;
    s.weakUntil = this.host.now() + USE_MS;
    // An ultimate that is paid for in charge has no cooldown to stretch: it only hits softer.
    if (!foe.isChargedUltimateId(id)) foe.scaleStampedCooldown(id, 1 + CD_GAIN * lv);
    this.host.felt(owner, foe, lv);
  }

  /** Everybody else on the other side: no abilities to watch, so they just fade. */
  tickPlain(list: Fighter[], delta: number): void {
    const on = new Set(list);
    for (const f of this.plain.keys()) if (!on.has(f)) { f.muteOutgoingMult = 1; this.plain.delete(f); }
    for (const f of on) {
      const ms = (this.plain.get(f) ?? 0) + delta;
      this.plain.set(f, ms);
      f.muteOutgoingMult = 1 - PLAIN_LOSS * this.plainLevel(f);
    }
  }
  plainLevel(f: Fighter): number { return Math.max(0, Math.min(1, ((this.plain.get(f) ?? 0) - GRACE_MS) / DRAIN_MS)); }
}
