/**
 * Charms: 150 rune stat boosts that slot into an element's crest. Pure data and pure functions — `CharmsKit`
 * makes the numbers real, `CharmSave` remembers who owns what, `CharmDefs` is the table.
 *
 * Every percentage here is a whole number (15 = 15%). A charm only ever changes its own wearer: nothing edits
 * the opponent's stats, so all of them work unchanged against a real player online.
 */

export type CharmCategory = 'offense' | 'defense' | 'support';

/** Stats that can also be granted only while a condition holds. */
export interface CharmLiveStats {
  /** % more damage dealt, every kind of hit. */
  damage?: number;
  /** % added critical chance (a crit is double damage). */
  crit?: number;
  /** % less damage taken; negative is a vulnerability. */
  armor?: number;
  /** % chance to dodge a hit outright. */
  dodge?: number;
  /** % of damage dealt that comes back as health. */
  lifesteal?: number;
  /** HP a second. */
  regen?: number;
  /** % faster movement; negative is slower. */
  speed?: number;
}

export interface CharmStats extends CharmLiveStats {
  maxHp?: number;
  shieldHp?: number;
  shieldCharges?: number;
  /** % added to what a crit multiplies by. */
  critDmg?: number;
  /** % more from damage over time. */
  dotDmg?: number;
  /** % longer damage over time (and the other status effects that share its clock). */
  dotDur?: number;
  /** % wider splash and area damage. */
  splash?: number;
  /** % of damage taken thrown back. */
  reflect?: number;
  /** % more from every heal. */
  heal?: number;
  /** % shorter cooldowns. */
  cdr?: number;
  /** % less charge needed for the ultimate. */
  ultCost?: number;
  /** % of the ultimate already charged at the opening bell. */
  ultStart?: number;
}

export type CharmCondition =
  | 'low' | 'high' | 'opening' | 'close' | 'far' | 'still' | 'moving' | 'hurt' | 'foeLow' | 'foeHigh' | 'ult';

export const OPENING_MS = 10_000;
export const HURT_MS = 3000;
export const ULT_MS = 6000;
export const CLOSE_PX = 150;
export const FAR_PX = 320;
export const LOW_HP = 0.35;
export const HIGH_HP = 0.8;
export const FOE_LOW_HP = 0.3;
export const FOE_HIGH_HP = 0.8;

const CONDITION_TEXT: Record<CharmCondition, string> = {
  low: 'Below 35% HP', high: 'Above 80% HP', opening: 'First 10 seconds', close: 'Near your target', far: 'Far from your target',
  still: 'Standing still', moving: 'On the move', hurt: 'For 3s after being hit', foeLow: 'Against foes below 30% HP', foeHigh: 'Against foes above 80% HP',
  ult: 'For 6s after your ultimate',
};

/**
 * One-off effects. Each belongs to exactly one charm (`.check-charms.mjs` holds us to it), so two charms never do the
 * same trick; the number is what the greater form raises. The fixed parts are written into the text and into `CharmsKit`.
 * "Ability" means anything but the click, and the same one counts at most once a second.
 */
export const POWER_TEXT = {
  // Healing
  recover: (v: number) => `Win back ${v}% of every hit you take over the next 4s`,
  castHeal: (v: number) => `Casting an ability heals ${v}`,
  overheal: (v: number) => `Healing past full health becomes shield, up to ${v}`,
  grow: (v: number) => `Gain 5 max HP every 10 seconds, up to +${v}`,
  rewind: (v: number) => `Once a fight, falling below 25% HP gives back ${v}% of what you lost in the last 4s`,
  secondHead: (v: number) => `Twice a fight, falling below 40% HP heals ${v}`,
  nthHeal: (v: number) => `Every 8th hit you land heals ${v}`,
  dodgeHeal: (v: number) => `Dodging with a charm heals ${v}`,
  luckyHeal: (v: number) => `${v}% chance for a hit to heal you 10 instead`,
  quietRegen: (v: number) => `After 4s without being hit: +${v} HP a second`,
  ultHeal: (v: number) => `Your ultimate heals you for ${v}`,
  dotSteal: (v: number) => `Heal ${v}% of your damage over time`,
  healUlt: (v: number) => `Every 10 HP healed charges ${v}% of your ultimate`,
  healSpeed: (v: number) => `A heal of 4 or more: +${v}% move speed for 2s`,
  healDamage: (v: number) => `A heal of 4 or more: +${v}% damage for 3s`,
  // Shields and armour
  castShield: (v: number) => `Casting an ability adds ${v} shield, up to 30`,
  shieldRegrow: (v: number) => `After 4s without being hit, shield grows back to ${v}`,
  stillShield: (v: number) => `Standing still weaves a shield, up to ${v}`,
  shieldArmor: (v: number) => `While you have shield: ${v}% less damage taken`,
  shieldDamage: (v: number) => `While you have shield: +${v}% damage`,
  plate: (v: number) => `Every ${v} seconds, ready a block for one hit`,
  sureDodge: (v: number) => `Dodge one hit for certain every ${v} seconds`,
  flat: (v: number) => `Every hit you take does ${v} less`,
  bigHit: (v: number) => `Hits of 25 or more do ${v}% less`,
  brace: (v: number) => `A hit within 2s of the last does ${v}% less`,
  harden: (v: number) => `1% less damage taken every 4 seconds, up to ${v}%`,
  cheatDeath: (v: number) => `Once a fight, a killing blow leaves you on ${v} HP`,
  // Hitting back
  third: (v: number) => `Every 3rd hit you take is thrown back at ${v}%`,
  resonance: (v: number) => `Every 60 damage you take rings out for ${v}`,
  farReflect: (v: number) => `Reflect ${v}% of hits taken far from your target`,
  burnBack: (v: number) => `Being hit sets the nearest foe alight for ${v} over 3s`,
  thorns: (v: number) => `Foes near you take ${v} damage a second`,
  // Cooldowns
  hurtCdr: (v: number) => `Each hit you take cuts ${v}s off your cooldowns`,
  castChain: (v: number) => `Casting an ability cuts ${v}s off the others`,
  freeCast: (v: number) => `${v}% chance for an ability to cost no cooldown`,
  dotCdr: (v: number) => `Your damage-over-time ticks cut ${v}s off your cooldowns`,
  clock: (v: number) => `Every 10 seconds, ${v}s drops off your cooldowns`,
  moveCdr: (v: number) => `On the move, cooldowns run ${v}% faster`,
  ultCdr: (v: number) => `For 6s after your ultimate, cooldowns run ${v}% faster`,
  ultReset: (v: number) => `Your ultimate cuts ${v}s off every other cooldown`,
  // Ultimate
  ultTrickle: (v: number) => `Your ultimate charges itself, ${v}% a second`,
  ultRefund: (v: number) => `Keep ${v}% of your ultimate's charge when you use it`,
  hurtUlt: (v: number) => `Damage you take charges your ultimate ${v}% more`,
  ultPower: (v: number) => `Damage rises with your ultimate's charge, up to +${v}%`,
  // Speed
  tide: (v: number) => `For 3 seconds in every 9: +${v}% move speed`,
  ramp: (v: number) => `+1% move speed every 2 seconds, up to +${v}%`,
  missingSpeed: (v: number) => `Faster the more HP you have lost, up to +${v}%`,
  boon: (v: number) => `Every 10s a new boon: +${v}% damage, ${v}% less damage taken, or +${v}% speed`,
  // Damage that builds
  crescendo: (v: number) => `+2% damage for each hit in a row, up to +${v}%; being hit ends it`,
  war: (v: number) => `+2% damage every 5 seconds, up to +${v}%`,
  greed: (v: number) => `+1% damage for every 60 you have dealt, up to +${v}%`,
  momentum: (v: number) => `Damage builds as you keep moving, up to +${v}%`,
  verdict: (v: number) => `Damage rises as your target loses health, up to +${v}%`,
  bully: (v: number) => `While you have more HP than your target: +${v}% damage`,
  polarity: (v: number) => `For 5 seconds in every 10: +${v}% damage`,
  stillFoe: (v: number) => `Against foes standing still: +${v}% damage`,
  // One hit in particular
  palette: (v: number) => `Cast 3 different abilities: your next hit does +${v}%`,
  castHit: (v: number) => `The first hit after casting an ability does +${v}%`,
  travel: (v: number) => `Every 400 paces, your next hit does +${v}%`,
  ambush: (v: number) => `After 3s without landing a hit, the next is a crit with +${v}% damage`,
  nth: (v: number) => `Every 5th hit does +${v}%`,
  rapid: (v: number) => `A hit within 1s of your last does +${v}%`,
  heavy: (v: number) => `Your hits of 25 or more do +${v}%`,
  gamble: (v: number) => `Every hit rolls its luck: −20% to +${v}% damage`,
  fate: (v: number) => `${v}% chance for a hit to do triple damage`,
  echo: (v: number) => `${v}% chance for a hit to strike again at half damage`,
  halflife: (v: number) => `Hits also take 2% of your target's current HP, up to ${v}`,
  // Damage over time, and damage on its own
  bleed: (v: number) => `Hits bleed for ${v}% of their damage over 3s`,
  ignite: (v: number) => `Every 5 seconds, a hit sets its target alight for ${v} over 3s`,
  dotCrit: (v: number) => `${v}% chance for a damage-over-time tick to do double`,
  dotLow: (v: number) => `Damage over time does ${v}% more to foes below half HP`,
  vsDot: (v: number) => `+${v}% damage to foes your damage over time is working on`,
  fallout: (v: number) => `Your ultimate leaves the nearest foe burning for ${v} over 6s`,
  castZap: (v: number) => `Casting an ability shocks the nearest foe for ${v}`,
  bees: (v: number) => `A bee stings the nearest foe for ${v} every 3 seconds`,
};
export type CharmPower = keyof typeof POWER_TEXT;

export interface CharmEffect {
  stats?: CharmStats;
  when?: Partial<Record<CharmCondition, CharmLiveStats>>;
  powers?: Partial<Record<CharmPower, number>>;
}

export type CharmSource =
  | { kind: 'court'; court: string }
  | { kind: 'fish'; isle: string }
  | { kind: 'star'; sign: string };

export interface CharmDef {
  id: string;
  name: string;
  category: CharmCategory;
  /** Which carved design (see RuneArt), and which of its colourways. */
  glyph: string;
  variant: number;
  source: CharmSource;
  base: CharmEffect;
  greater: CharmEffect;
}

const LABEL: Record<keyof CharmStats, (v: number) => string> = {
  damage: (v) => `${sign(v)}% damage`,
  crit: (v) => `${sign(v)}% crit chance`,
  critDmg: (v) => `${sign(v)}% crit damage`,
  dotDmg: (v) => `Damage over time deals ${Math.abs(v)}% ${v >= 0 ? 'more' : 'less'}`,
  dotDur: (v) => `Damage over time lasts ${Math.abs(v)}% ${v >= 0 ? 'longer' : 'shorter'}`,
  splash: (v) => `${sign(v)}% splash and area radius`,
  lifesteal: (v) => `Heal ${v}% of damage dealt`,
  maxHp: (v) => `${sign(v)} HP`,
  shieldHp: (v) => `${sign(v)} shield HP`,
  shieldCharges: (v) => `Block the first ${v === 1 ? 'hit' : `${v} hits`}`,
  armor: (v) => (v >= 0 ? `${v}% less damage taken` : `${-v}% more damage taken`),
  dodge: (v) => `${sign(v)}% dodge chance`,
  reflect: (v) => `Reflect ${v}% of damage taken`,
  regen: (v) => `${sign(v)} HP a second`,
  heal: (v) => `${sign(v)}% healing received`,
  speed: (v) => `${sign(v)}% move speed`,
  cdr: (v) => (v >= 0 ? `${v}% shorter cooldowns` : `${-v}% longer cooldowns`),
  ultCost: (v) => (v >= 0 ? `Ultimate costs ${v}% less` : `Ultimate costs ${-v}% more`),
  ultStart: (v) => `Ultimate starts ${v}% charged`,
};
const sign = (v: number): string => `${v >= 0 ? '+' : '−'}${Math.abs(v)}`;

/** The card text, generated from the numbers that are applied. */
export function describeCharm(e: CharmEffect): string[] {
  const line = (s: CharmStats): string[] =>
    (Object.keys(s) as (keyof CharmStats)[]).filter((k) => s[k]).map((k) => LABEL[k](s[k]!));
  const out = line(e.stats ?? {});
  for (const [c, s] of Object.entries(e.when ?? {})) out.push(`${CONDITION_TEXT[c as CharmCondition]}: ${line(s!).join(', ')}`);
  for (const [p, v] of Object.entries(e.powers ?? {})) out.push(POWER_TEXT[p as CharmPower](v!));
  return out;
}

/** Everything a crest's charms add up to. Percentages add; `CharmsKit` turns the sums into multipliers. */
export function mergeCharms(list: CharmEffect[]): Required<CharmEffect> {
  const out: Required<CharmEffect> = { stats: {}, when: {}, powers: {} };
  const add = (to: CharmStats, from: CharmStats): void => {
    for (const k of Object.keys(from) as (keyof CharmStats)[]) to[k] = (to[k] ?? 0) + (from[k] ?? 0);
  };
  for (const e of list) {
    if (e.stats) add(out.stats, e.stats);
    for (const [c, s] of Object.entries(e.when ?? {})) add((out.when[c as CharmCondition] ??= {}), s!);
    for (const [p, v] of Object.entries(e.powers ?? {}) as [CharmPower, number][]) {
      const had = out.powers[p];
      // Two of the same trick (a charm and a mutation, say) add up; two of "one every N seconds" come round sooner.
      out.powers[p] = had === undefined ? v : p === 'plate' || p === 'sureDodge' ? +(1 / (1 / had + 1 / v)).toFixed(1) : had + v;
    }
  }
  return out;
}
