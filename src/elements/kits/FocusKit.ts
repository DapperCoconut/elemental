import type { DamageOpts, Fighter as FighterT } from '../../entities/Fighter';
import { Fighter } from '../../entities/Fighter';
import { FocusDef, getFocusById } from '../../data/Focuses';

type Owner = 'player' | 'npc';

export interface FocusArenaApi {
  readonly player: FighterT;
  readonly npc: FighterT;
  /** Everyone the player is fighting right now. */
  readonly enemies: FighterT[];
  readonly now: number;
  /** The opponent is a person: their own sim runs their focus's numbers. */
  readonly isOnline: boolean;
  isElement(owner: Owner, elementId: string): boolean;
  /** The player's own burn lives on the arena rather than on the Fighter. */
  readonly playerBurningUntil: number;
  ignitePlayer(until: number): void;
}

/** Burn focus: how long a hit burns, how hot the pile gets, and how often one more hit can add to it. */
const BURN_MS = 3000;
const BURN_STACKS = 4;
const BURN_STACK_GAP_MS = 300;
/** Destruction focus: how long being hit sets its owner alight, and what being alight is worth. */
const SELF_BURN_MS = 1500;
const ALIGHT_HIT = 1.65 / 1.35;

/**
 * Both sides' focus for one match: which one, and the plain numbers of it (`FocusStats`). The numbers
 * go through `Fighter.focusHit` — the one place every hit passes — so they are true of a punch, a beam
 * and a burn alike. What a focus *does* beyond that lives in the element's own kit, behind `has()`;
 * the exceptions are Fire's Burn and Destruction, whose rule is "on any hit" and so belongs here.
 *
 * Online each sim owns its own player's focus: hits out are scaled as they are dealt, hits in as they
 * land, exactly like charms. The opponent's id is only used for how their kit looks and behaves.
 */
export class FocusKit {
  private ids: Record<Owner, string | null> = { player: null, npc: null };
  private armed = false;
  private elapsed = 0;
  private splashApplied: Record<Owner, number> = { player: 1, npc: 1 };
  private carry = new WeakMap<FighterT, number>();
  private stackedAt = new WeakMap<FighterT, number>();
  /** Extra damage on each tick of the player's own burn (a Burn-focus opponent's pile). */
  private stokeOnPlayer = 0;

  constructor(private api: FocusArenaApi) {}

  /** Match start, before any kit is built, so the tint is right from the first thing drawn. */
  begin(player: string | null, npc: string | null): void {
    this.ids = { player: player && getFocusById(player) ? player : null, npc: npc && getFocusById(npc) ? npc : null };
    this.armed = false;
    this.elapsed = 0;
    this.splashApplied = { player: 1, npc: 1 };
    this.carry = new WeakMap();
    this.stackedAt = new WeakMap();
    this.stokeOnPlayer = 0;
    Fighter.focusHit = null;
  }

  /** Once both fighters exist: the numbers go live. */
  arm(): void {
    this.armed = true;
    this.apply('player');
    this.apply('npc');
    Fighter.focusHit = this.ids.player || this.ids.npc ? (v, n, o) => this.onHit(v, n, o) : null;
  }

  /** Change one side's focus mid-fight: a City draft pick, or an element swap dropping it. */
  equip(owner: Owner, id: string | null): void {
    if (this.ids[owner] === id) return;
    this.ids[owner] = id && getFocusById(id) ? id : null;
    if (this.armed) this.arm();
  }

  id(owner: Owner): string | null { return this.ids[owner]; }

  /** The focus in play on that side: none while a borrowed or swapped-in element is live. */
  def(owner: Owner): FocusDef | undefined {
    const d = getFocusById(this.ids[owner]);
    return d && this.api.isElement(owner, d.elementId) ? d : undefined;
  }

  has(owner: Owner, id: string): boolean {
    return this.ids[owner] === id && !!this.def(owner);
  }

  speedMult(owner: Owner): number {
    if (owner === 'npc' && this.api.isOnline) return 1;
    return this.def(owner)?.stats.speed ?? 1;
  }

  /** Extra damage per tick of the burn on the player; the arena's burn loop reads it. */
  burnStoke(burning: boolean): number {
    if (!burning) this.stokeOnPlayer = 0;
    return this.stokeOnPlayer;
  }

  update(delta: number): void { this.elapsed += delta; }

  private apply(owner: Owner): void {
    const f = owner === 'player' ? this.api.player : this.api.npc;
    if (!f || (owner === 'npc' && this.api.isOnline)) return;
    const splash = this.def(owner)?.stats.splash ?? 1;
    f.splashRadiusMult *= splash / this.splashApplied[owner];
    this.splashApplied[owner] = splash;
    f.focusCooldown = this.ids[owner] ? (abilityId) => this.cooldown(owner, abilityId) : null;
  }

  private cooldown(owner: Owner, abilityId: string): number {
    const s = this.def(owner)?.stats;
    if (!s) return 1;
    const tired = s.tiring ? 1 + (s.tiring.to - 1) * Math.min(1, this.elapsed / s.tiring.ms) : 1;
    return (s.cooldown ?? 1) * (s.cooldowns?.[abilityId] ?? 1) * tired;
  }

  private burning(owner: Owner): boolean {
    return (owner === 'player' ? this.api.playerBurningUntil : this.api.npc.burningUntil) > this.api.now;
  }

  private onHit(victim: FighterT, amount: number, opts?: DamageOpts): number {
    if (opts?.selfInflicted) return amount;
    const { player, npc, isOnline } = this.api;
    const dot = !!(opts?.dot || opts?.fireDot);
    let mult = 1;

    // Going out. A relayed hit was already scaled on the sim it came from.
    const by: Owner | null = opts?.netApplied ? null
      : victim === player ? (isOnline ? null : 'npc')
      : victim.lastDamageOwner !== 'npc' && this.api.enemies.includes(victim) ? 'player' : null;
    const out = by ? this.def(by) : undefined;
    if (by && out) {
      mult *= dot ? out.stats.dot ?? 1 : out.stats.hit ?? 1;
      if (out.id === 'fire-destruction' && this.burning(by)) mult *= ALIGHT_HIT;
      if (out.id === 'fire-burn' && !dot) this.ignite(victim);
    }

    // Coming in.
    const side: Owner | null = victim === player ? 'player' : victim === npc && !isOnline ? 'npc' : null;
    const own = side ? this.def(side) : undefined;
    if (side && own && !opts?.trueDamage) {
      mult *= own.stats.taken ?? 1;
      if (own.id === 'fire-destruction' && !dot) {
        const until = this.api.now + SELF_BURN_MS * victim.statusDurMult;
        if (side === 'player') this.api.ignitePlayer(until);
        else victim.burningUntil = Math.max(victim.burningUntil, until);
      }
    }

    if (mult === 1) return amount;
    if (!dot && amount >= 4) return Math.max(1, Math.round(amount * mult));
    // Ticks are often 1 or 2, so the fraction is kept for the next one.
    const owed = amount * mult + (this.carry.get(victim) ?? 0);
    const whole = Math.floor(owed + 1e-6);
    this.carry.set(victim, owed - whole);
    return whole;
  }

  /** Burn focus: every hit sets its victim alight, and each one that lands makes the fire hotter. */
  private ignite(victim: FighterT): void {
    const now = this.api.now;
    const until = now + BURN_MS * victim.statusDurMult;
    const more = now - (this.stackedAt.get(victim) ?? -Infinity) >= BURN_STACK_GAP_MS;
    if (victim === this.api.player) {
      if (more && this.burning('player')) this.stokeOnPlayer = Math.min(BURN_STACKS, this.stokeOnPlayer + 1);
      this.api.ignitePlayer(until);
    } else {
      if (more && victim.burningUntil > now) victim.fireStokeBonus = Math.min(Math.max(BURN_STACKS, victim.fireStokeBonus), victim.fireStokeBonus + 1);
      victim.burningUntil = Math.max(victim.burningUntil, until);
    }
    if (more) this.stackedAt.set(victim, now);
  }
}
