import type { Fighter } from '../entities/Fighter';
import { STATUS_DESCRIPTORS, remainingMs, type StatusDescriptor } from '../combat/StatusEffects';

/**
 * Generic status-effect mirroring for online PvP.
 *
 * Damage is attacker-authoritative (see `Fighter.netAuthoritativeDamage`), which fixes
 * "my attacks do nothing" — but a debuff is not a hit. An opponent's freeze, silence,
 * slow or poison is applied by *their* sim to *their* replica of us, and only reaches
 * our real fighter if the ability's npc-side replay happens to reproduce it. Rather than
 * trust ~200 replay paths to each apply their own effects, this diffs the generic
 * `Fighter` status fields off the replica and ships them across at 10 Hz.
 *
 * Merge rule: a mirrored effect is only ever *added*. Anything the opponent isn't
 * applying is left alone, so our own self-applied buffs and locally-replayed debuffs
 * are never stomped. Timers are relayed as remaining milliseconds — the two machines
 * share no clock — and re-based on arrival.
 */

/** One mirrored effect: a timer (`ms` left) or a plain magnitude (`v`). */
export interface NetStatusEntry {
  /** Descriptor id (timers) or field key (numerics). */
  i: string;
  /** Milliseconds left, for timers. */
  ms?: number;
  /** 1 when the source expiry is on the wall clock rather than the game clock. */
  w?: 1;
  /** Magnitude, for numeric fields. */
  v?: number;
}

/**
 * Timer statuses worth mirroring: every generic debuff a fighter can put on another one.
 * Buff timers are omitted — they are always self-applied, so the owner's own sim has them.
 */
const MIRRORED_TIMERS = new Set([
  'molten', 'burning', 'lava-burn', 'oily-burn', 'toxic', 'bleeding', 'sickness',
  'frozen', 'rime', 'deep-frozen', 'chicken', 'disarmed', 'silenced', 'chain-bound', 'skewered', 'vibration', 'wrenched',
  'confused', 'wandering', 'hallucinating', 'lagging', 'panicked', 'intoxicated', 'unsteady',
  'high-gravity', 'inverted', 'exposed', 'purged', 'venom-rot', 'venom-vuln', 'venom-paralyzed', 'venom-melting', 'heal-block', 'dark-link', 'oily',
  'gold-heart', 'stalked', 'stunned', 'out-of-tune',
  'rad-mutated', 'over-radiated', 'devotion-slow', 'gold-hex', 'wood-slow',
  'pain-lock', 'pressure-slow', 'grounded', 'astra-slow', 'emotion-depressed', 'air-winded', 'air-shredded',
  'memory-sealed',
  'string-hexed', 'string-snared', 'string-infested',
  'ink-slip', 'ink-flat', 'gravity-flat', 'shadow-sick',
  'sound-dance', 'sound-dissonant', 'dream-nightmare', 'dream-clawed', 'dream-paralysis', 'turned-around',
  'gas-haze', 'shroomed',
  'arcana-algae', 'arcana-caught', 'math-headache', 'myth-stone-slow',
]);

const TIMER_DESCRIPTORS: StatusDescriptor[] = STATUS_DESCRIPTORS
  .filter((d) => d.kind === 'timer' && !!d.write && MIRRORED_TIMERS.has(d.id));

interface NetNumericField {
  i: string;
  read(f: Fighter): number;
  /** Applied only when the incoming value is "worse" than what we already have. */
  apply(f: Fighter, v: number): void;
  /**
   * Undo the mirror. Called the first tick the opponent stops sending this one, so a
   * stack or flag we only ever learned about over the wire can't stick forever.
   */
  clear(f: Fighter): void;
}

/**
 * Numeric companions to the timers above (a toxic timer with no dps ticks nothing), plus
 * the stack-based debuffs and the two aggregate channels that have no field of their own.
 */
const NUMERIC_FIELDS: NetNumericField[] = [
  { i: 'bleed', read: (f) => (f.bleeding ? 1 : 0), apply: (f, v) => { if (v > 0) f.bleeding = true; }, clear: (f) => { f.bleeding = false; } },
  { i: 'chain', read: (f) => (f.magicChainBound ? 1 : 0), apply: (f, v) => { if (v > 0) f.magicChainBound = true; }, clear: (f) => { f.magicChainBound = false; } },
  { i: 'toxdps', read: (f) => f.toxicDps, apply: (f, v) => { f.toxicDps = Math.max(f.toxicDps, v); }, clear: (f) => { f.toxicDps = 0; } },
  { i: 'wrench', read: (f) => f.castPunishDamage, apply: (f, v) => { f.castPunishDamage = Math.max(f.castPunishDamage, v); }, clear: (f) => { f.castPunishDamage = 0; } },
  { i: 'aimoff', read: (f) => f.aimOffsetBonusDeg, apply: (f, v) => { f.aimOffsetBonusDeg = Math.max(f.aimOffsetBonusDeg, v); }, clear: (f) => { f.aimOffsetBonusDeg = 0; } },
  { i: 'stoke', read: (f) => f.fireStokeBonus, apply: (f, v) => { f.fireStokeBonus = Math.max(f.fireStokeBonus, v); }, clear: (f) => { f.fireStokeBonus = 0; } },
  { i: 'darkv', read: (f) => f.darkVulnStacks, apply: (f, v) => { f.darkVulnStacks = Math.max(f.darkVulnStacks, v); }, clear: (f) => { f.darkVulnStacks = 0; } },
  // Alcohol: the attacker's flasks and puddles make its replica of us drunk; we keep the larger.
  { i: 'drunk', read: (f) => Math.round(f.drunkenness), apply: (f, v) => { f.drunkenness = Math.max(f.drunkenness, v); }, clear: () => {} },
  // Magic (id `arcana`): the ocean realm's salt thirst, kept at the larger.
  { i: 'arcthirst', read: (f) => Math.round(f.arcanaThirst), apply: (f, v) => { f.arcanaThirst = Math.max(f.arcanaThirst, v); }, clear: () => {} },
  // Shadow's bar is decided by the Shadow's sim alone (it decays and empties there too): take it as sent.
  { i: 'hope', read: (f) => f.hopelessness, apply: (f, v) => { f.hopelessness = v; }, clear: (f) => { f.hopelessness = 0; } },
  // Silence F+ Despress: the stack count rides with its own expiry (stacks without a clock
  // would never lapse on the victim's side).
  {
    i: 'desp',
    read: (f) => f.activeDespressStacks(),
    apply: (f, v) => {
      if (v <= 0) return;
      // Refreshed by every 10 Hz tick the sender still has it; lapses shortly after it stops.
      f.despressStacks = Math.max(f.activeDespressStacks(), v);
      f.despressUntil = Math.max(f.despressUntil, Date.now() + 400);
    },
    clear: (f) => { f.despressStacks = 0; f.despressUntil = 0; },
  },
  // Light's phase: the phased side's own sim decides which of its shots pass through.
  {
    i: 'lphase',
    read: (f) => f.lightPhase,
    apply: (f, v) => {
      if (v <= 0) return;
      f.lightPhaseStacks = v;
      f.lightPhaseUntil = Math.max(f.lightPhaseUntil, Date.now() + 400);
    },
    clear: (f) => { f.lightPhaseStacks = 0; f.lightPhaseUntil = 0; },
  },
  // Radiation's irradiated: the healing lock is read inside `Fighter.heal` on the victim's own
  // sim, so it has to travel. Sent as remaining ms and re-based on arrival.
  {
    i: 'irrad',
    read: (f) => Math.max(0, f.healInvertedUntil - Date.now()),
    apply: (f, v) => { if (v > 0) f.healInvertedUntil = Math.max(f.healInvertedUntil, Date.now() + v); },
    clear: (f) => { f.healInvertedUntil = 0; },
  },
  // Illusion Bomb Dance: which way the view is turned rides with the timer above. Only ever
  // adopted when we are not already turned, so a refresh never re-rolls our camera.
  {
    i: 'vturn',
    read: (f) => f.viewTurnQuarter,
    apply: (f, v) => { if (v > 0 && f.viewTurnQuarter <= 0) f.viewTurnQuarter = Math.round(v); },
    clear: (f) => { f.viewTurnQuarter = 0; },
  },
  { i: 'vuln', read: (f) => (f.vulnerableNextHit ? 1 : 0), apply: (f, v) => { if (v > 0) f.vulnerableNextHit = true; }, clear: (f) => { f.vulnerableNextHit = false; } },
  // Myth's pistol stacks: the count rides with its own expiry, like Despress.
  {
    i: 'mythv',
    read: (f) => (Date.now() < f.mythVulnUntil ? f.mythVulnStacks : 0),
    apply: (f, v) => {
      if (v <= 0) return;
      f.mythVulnStacks = Math.max(Date.now() < f.mythVulnUntil ? f.mythVulnStacks : 0, v);
      f.mythVulnUntil = Math.max(f.mythVulnUntil, Date.now() + 400);
    },
    clear: (f) => { f.mythVulnStacks = 0; f.mythVulnUntil = 0; },
  },
  // Memory's shards: only the thrower's sim latches them, onto its replica of us. The count rides
  // with its own short expiry, like Despress, so the static on our screen lapses with the last one.
  {
    i: 'mshard',
    read: (f) => f.memoryShards.filter((u) => u > Date.now()).length,
    apply: (f, v) => {
      if (v <= 0) return;
      f.memoryShardMirror = Math.round(v);
      f.memoryShardMirrorUntil = Date.now() + 400;
    },
    clear: (f) => { f.memoryShardMirror = 0; f.memoryShardMirrorUntil = 0; },
  },
  // Permanent by design on both sims — mirrored once, never cleared.
  { i: 'carrier', read: (f) => (f.sicknessCarrier ? 1 : 0), apply: (f, v) => { if (v > 0) f.sicknessCarrier = true; }, clear: () => {} },
  { i: 'atkint', read: (f) => f.attackIntervalMult, apply: (f, v) => { f.attackIntervalMult = Math.max(f.attackIntervalMult, v); }, clear: (f) => { f.attackIntervalMult = 1; } },
  { i: 'incdmg', read: (f) => f.incomingDamageMultiplier, apply: (f, v) => { f.incomingDamageMultiplier = Math.max(f.incomingDamageMultiplier, v); }, clear: (f) => { f.incomingDamageMultiplier = 1; } },
  { i: 'outdmg', read: (f) => f.outgoingDamageMult, apply: (f, v) => { f.outgoingDamageMult = Math.min(f.outgoingDamageMult, v); }, clear: (f) => { f.outgoingDamageMult = 1; } },
  // Gold's heart: how full of stress it is. Drawn on the victim; only the attacker's sim decides it.
  { i: 'gstress', read: (f) => f.goldHeartStress, apply: (f, v) => { f.goldHeartStress = v; }, clear: (f) => { f.goldHeartStress = 0; } },
  // Gold's Ruby Vigor: max HP the attacker's picks take off. The victim's kit applies the delta.
  { i: 'gvig', read: (f) => f.goldVigorCut, apply: (f, v) => { f.goldVigorCut = v; }, clear: (f) => { f.goldVigorCut = 0; } },
  // Devotion's faith: decided on the priest's sim; a mirror only ever raises it.
  { i: 'fth', read: (f) => f.devotionFaith, apply: (f, v) => { f.devotionFaith = Math.max(f.devotionFaith, v); }, clear: () => {} },
  // Venom's toxin stacks (0–100): they never fade, and only the venom's sim lays them; a mirror only ever raises it.
  { i: 'tox', read: (f) => f.toxinStacks, apply: (f, v) => { f.toxinStacks = Math.max(f.toxinStacks, v); }, clear: () => {} },
  // Wood's Taint: permanent, decided on the ent's sim; a mirror only ever raises it.
  // Pressure Point's PainLock: what each cast costs rides with the timer above (a lock with no
  // price would jolt nothing). The slow's strength likewise.
  { i: 'plkd', read: (f) => f.painLockDamage, apply: (f, v) => { f.painLockDamage = Math.max(f.painLockDamage, v); }, clear: (f) => { f.painLockDamage = 0; } },
  { i: 'plks', read: (f) => f.painLockStunMs, apply: (f, v) => { f.painLockStunMs = Math.max(f.painLockStunMs, v); }, clear: (f) => { f.painLockStunMs = 0; } },
  {
    i: 'pslow',
    read: (f) => (Date.now() < f.pressureSlowUntil ? f.pressureSlowFactor : 0),
    apply: (f, v) => { if (v > 0 && v < 1) f.pressureSlowFactor = Math.min(Date.now() < f.pressureSlowUntil ? f.pressureSlowFactor : 1, v); },
    clear: (f) => { f.pressureSlowFactor = 1; },
  },
  // Dream: drowsiness and sleep are decided on the dreamer's sim. They land in their own fields,
  // and DreamKit folds them in — it has to be able to ignore a report that was already stale
  // when it arrived, or the hit that woke a sleeper here would be undone a tick later.
  { i: 'ddrw', read: (f) => f.dreamDrowsy, apply: (f, v) => { f.dreamNetDrowsy = v; }, clear: (f) => { f.dreamNetDrowsy = 0; } },
  { i: 'dslp', read: (f) => (f.dreamAsleep ? 1 : 0), apply: (f, v) => { f.dreamNetAsleep = v > 0; }, clear: (f) => { f.dreamNetAsleep = false; } },
  { i: 'frost', read: (f) => f.frostStacks, apply: applyFrost, clear: (f) => { f.frostStacks = 0; f.frostStackTimers.length = 0; } },
  { i: 'vfrost', read: (f) => f.voidFrostStacks, apply: applyVoidFrost, clear: (f) => { f.voidFrostStacks = 0; f.voidFrostStackTimers.length = 0; } },
  { i: 'pfrost', read: (f) => f.permafrostStacks, apply: (f, v) => { f.permafrostStacks = Math.max(f.permafrostStacks, v); }, clear: () => {} },
  { i: 'pvoid', read: (f) => f.permavoidStacks, apply: (f, v) => { f.permavoidStacks = Math.max(f.permavoidStacks, v); }, clear: () => {} },
];

/** Frost/void stacks carry a per-stack expiry array; top it up so mirrored stacks still thaw. */
function applyFrost(f: Fighter, v: number): void {
  const now = Date.now();
  while (f.frostStacks < v) {
    f.frostStacks++;
    f.frostStackTimers.push(now + 3000);
  }
}

function applyVoidFrost(f: Fighter, v: number): void {
  const now = Date.now();
  while (f.voidFrostStacks < v) {
    f.voidFrostStacks++;
    f.voidFrostStackTimers.push(now + 3000);
  }
}

/** Neutral value for a numeric field — anything at neutral is simply not sent. */
function isNeutral(i: string, v: number): boolean {
  if (i === 'outdmg' || i === 'atkint' || i === 'incdmg') return Math.abs(v - 1) < 0.001;
  return v <= 0;
}

/**
 * Read every mirrored effect off `replica` — the local copy of the remote player, which
 * carries exactly the debuffs *we* have applied to them and nothing else.
 */
export function collectNetStatuses(replica: Fighter, nowWall: number, nowGame: number): NetStatusEntry[] {
  const out: NetStatusEntry[] = [];
  for (const desc of TIMER_DESCRIPTORS) {
    const until = desc.read(replica);
    const left = remainingMs(until, nowWall, nowGame);
    if (left <= 0) continue;
    // The two timebases are told apart by magnitude, the same way the tray does it.
    const entry: NetStatusEntry = { i: desc.id, ms: Math.round(left) };
    if (until > 1e11) entry.w = 1;
    out.push(entry);
  }
  for (const field of NUMERIC_FIELDS) {
    const v = field.read(replica);
    if (isNeutral(field.i, v)) continue;
    out.push({ i: field.i, v: Math.round(v * 1000) / 1000 });
  }
  return out;
}

const TIMER_BY_ID = new Map(TIMER_DESCRIPTORS.map((d) => [d.id, d]));
const NUMERIC_BY_ID = new Map(NUMERIC_FIELDS.map((f) => [f.i, f]));

/**
 * Apply a mirrored effect set to our own fighter, re-basing timers onto our clocks.
 *
 * `mirrored` is the id set applied last tick, owned by the caller: a stack or flag that
 * stops arriving is undone, since the only thing that knew about it was the wire. Timers
 * need no such bookkeeping — they run out on their own.
 */
export function applyNetStatuses(
  f: Fighter,
  entries: NetStatusEntry[],
  nowWall: number,
  nowGame: number,
  mirrored: Set<string>,
): void {
  const seen = new Set<string>();
  for (const e of entries) {
    if (e.ms !== undefined) {
      const desc = TIMER_BY_ID.get(e.i);
      if (!desc?.write) continue;
      const base = e.w ? nowWall : nowGame;
      const until = base + e.ms;
      // Only ever extend: a longer local copy (ours, or one the replay already applied) wins.
      if (remainingMs(desc.read(f), nowWall, nowGame) < e.ms) desc.write(f, until);
    } else if (e.v !== undefined) {
      const field = NUMERIC_BY_ID.get(e.i);
      if (!field) continue;
      field.apply(f, e.v);
      seen.add(e.i);
    }
  }
  for (const id of mirrored) {
    if (!seen.has(id)) NUMERIC_BY_ID.get(id)?.clear(f);
  }
  mirrored.clear();
  for (const id of seen) mirrored.add(id);
}
