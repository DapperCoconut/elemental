import type { CharmEffect } from './charms/CharmTypes';

/**
 * The mutation tree: what an enemy (or, in a Legends run or the City, you) can grow into.
 *
 * Six branches grow out of one core. Low nodes are plain stat growths, written as `CharmEffect`s so the
 * one engine that already makes charms true (`CharmsKit`) makes these true as well. The tip of each branch
 * is a fork of two *capstones*, which change how the fight is played; those live in
 * `src/mutations/MutationKit.ts`, one case each. The core itself opens only to a body with two capstones.
 *
 * A build is just a list of node ids. Its **level** is what those nodes cost.
 */

export type MutationBranch = 'brawn' | 'swift' | 'mind' | 'blight' | 'vital' | 'hide';

export type CapstoneId =
  | 'juggernaut' | 'frenzy' | 'crosscut' | 'slipstream' | 'watchers' | 'reprise'
  | 'eruption' | 'closingRing' | 'heartroot' | 'chrysalis' | 'carapace' | 'quake' | 'apex';

/** What a capstone does when it is a City player who carries it: plain numbers against husks. */
export interface CityMutation {
  hp?: number; speed?: number; dmg?: number; size?: number; regen?: number; lifesteal?: number;
  explode?: boolean; trail?: boolean; slowOnHit?: number; enrage?: boolean; pulse?: boolean; thorns?: number;
}

export interface MutationNode {
  id: string;
  name: string;
  emoji: string;
  /** The branch it belongs to; a graft (between two branches) names the first. */
  branch: MutationBranch;
  /** Grafts only: the second branch. */
  graft?: MutationBranch;
  /** 1–5 outward from the core. 6 is the core itself. */
  tier: number;
  cost: number;
  /** What it does, in the third person: it is read on enemies far more often than on yourself. */
  desc: string;
  needs: string[];
  /** One of `needs` is enough (default: all of them). */
  any?: boolean;
  effect?: CharmEffect;
  capstone?: CapstoneId;
  /** Capstones that make no sense on a body a person is steering. */
  foeOnly?: boolean;
  city?: CityMutation;
  cityDesc?: string;
  /** A MEGA mutation: a capstone many times over. In nobody's tree and never rolled; bounties carry them. */
  mega?: true;
}

export interface BranchDef { id: MutationBranch; name: string; color: number; blurb: string }

/** In order around the core. Neighbours here are the pairs that can be grafted. */
export const MUTATION_BRANCHES: BranchDef[] = [
  { id: 'brawn', name: 'Brawn', color: 0xff5a3c, blurb: 'Hits harder' },
  { id: 'swift', name: 'Swift', color: 0x5ad8ff, blurb: 'Moves faster, dodges more' },
  { id: 'mind', name: 'Mind', color: 0xb57aff, blurb: 'Casts more often' },
  { id: 'blight', name: 'Blight', color: 0xd8d23a, blurb: 'Burns, stings and poisons the ground' },
  { id: 'vital', name: 'Vital', color: 0x5fe07a, blurb: 'Heals' },
  { id: 'hide', name: 'Hide', color: 0xd0a468, blurb: 'Takes a beating' },
];

const BRANCH_BY_ID = new Map(MUTATION_BRANCHES.map((b) => [b.id, b]));
export const getBranch = (id: MutationBranch): BranchDef => BRANCH_BY_ID.get(id)!;

/** Seven growths and two capstones to a branch: 1 → a/b → a2/b2 → 4 → capA/capB. */
type Growth = [name: string, emoji: string, desc: string, effect: CharmEffect];
type Cap = { id: CapstoneId; name: string; emoji: string; desc: string; foeOnly?: boolean; city: CityMutation; cityDesc: string };

function branch(id: MutationBranch, g: [Growth, Growth, Growth, Growth, Growth, Growth], caps: [Cap, Cap]): MutationNode[] {
  const n = (suffix: string, tier: number, cost: number, row: Growth, needs: string[], any = false): MutationNode => ({
    id: `${id}-${suffix}`, name: row[0], emoji: row[1], desc: row[2], effect: row[3], branch: id, tier, cost, needs, any,
  });
  return [
    n('1', 1, 1, g[0], []),
    n('2a', 2, 1, g[1], [`${id}-1`]),
    n('2b', 2, 1, g[2], [`${id}-1`]),
    n('3a', 3, 1, g[3], [`${id}-2a`]),
    n('3b', 3, 1, g[4], [`${id}-2b`]),
    n('4', 4, 2, g[5], [`${id}-3a`, `${id}-3b`], true),
    ...caps.map((c): MutationNode => ({
      id: `${id}-${c.id}`, name: c.name, emoji: c.emoji, desc: c.desc, branch: id, tier: 5, cost: 3,
      needs: [`${id}-4`], capstone: c.id, foeOnly: c.foeOnly, city: c.city, cityDesc: c.cityDesc,
    })),
  ];
}

const graft = (
  a: MutationBranch, b: MutationBranch, name: string, emoji: string, desc: string, effect: CharmEffect,
): MutationNode => ({
  id: `graft-${a}-${b}`, name, emoji, desc, effect, branch: a, graft: b, tier: 3, cost: 2, needs: [`${a}-2b`, `${b}-2a`],
});

export const MUTATION_NODES: MutationNode[] = [
  ...branch('brawn', [
    ['Raw Muscle', '💪', '+12% damage', { stats: { damage: 12 } }],
    ['Razor Claws', '🐾', '+12% crit chance', { stats: { crit: 12 } }],
    ['Heavy Bones', '🦴', 'Hits of 25 or more do +25%', { powers: { heavy: 25 } }],
    ['Open Wounds', '🩸', 'Hits bleed for 20% of their damage over 3s', { powers: { bleed: 20 } }],
    ['Blood Rage', '😡', 'Below 35% HP: +30% damage, +15% speed', { when: { low: { damage: 30, speed: 15 } } }],
    ['Killer Instinct', '🎯', '+15% damage, and 30% more to anyone below 30% HP', { stats: { damage: 15 }, when: { foeLow: { damage: 30 } } }],
  ], [
    { id: 'juggernaut', name: 'Juggernaut', emoji: '🐗', foeOnly: true,
      desc: 'Every 10s it marks a lane and charges down it for 26. After the charge it is winded: 1.2s of standing still and taking 35% more damage.',
      city: { dmg: 0.25, explode: true }, cityDesc: '+25% damage, and husks you finish off burst.' },
    { id: 'frenzy', name: 'Frenzy', emoji: '🔥',
      desc: 'Every hit it lands adds +5% damage and +3% speed, up to 10 times. Every 40 damage it takes knocks off 3.',
      city: { dmg: 0.2, enrage: true }, cityDesc: '+20% damage, and far more below a third of your health.' },
  ]),
  ...branch('swift', [
    ['Quick Legs', '🦵', '+10% speed', { stats: { speed: 10 } }],
    ['Loose Joints', '🌀', '+8% dodge chance', { stats: { dodge: 8 } }],
    ["Runner's Lungs", '🫁', '+1% speed every 2 seconds, up to +15%', { powers: { ramp: 15 } }],
    ['Sixth Sense', '👁️', 'Dodges one hit for certain every 9 seconds', { powers: { sureDodge: 9 } }],
    ['Head of Steam', '💨', 'Damage builds as it keeps moving, up to +25%', { powers: { momentum: 25 } }],
    ['Windborn', '🪽', '+12% speed, and cooldowns run 20% faster on the move', { stats: { speed: 12 }, powers: { moveCdr: 20 } }],
  ], [
    { id: 'crosscut', name: 'Crosscut', emoji: '⚔️', foeOnly: true,
      desc: 'Every 7s it slashes straight past its target. The cut hangs in the air for 0.7s, then goes off for 20.',
      city: { speed: 0.15, dmg: 0.15 }, cityDesc: '+15% speed and +15% damage.' },
    { id: 'slipstream', name: 'Slipstream', emoji: '🌬️',
      desc: 'A band of wind drifts across the arena, dragging foes along. Inside it, the mutant moves 50% faster.',
      city: { speed: 0.35 }, cityDesc: '+35% speed.' },
  ]),
  ...branch('mind', [
    ['Sharp Mind', '🧠', '10% shorter cooldowns', { stats: { cdr: 10 } }],
    ['Quick Study', '📖', 'Casting an ability cuts 0.6s off the others', { powers: { castChain: 0.6 } }],
    ['Dark Thoughts', '🌑', 'Ultimate costs 20% less', { stats: { ultCost: 20 } }],
    ['Free Thinking', '💭', '15% chance for an ability to cost no cooldown', { powers: { freeCast: 15 } }],
    ['Head Start', '⏩', 'Ultimate starts 40% charged', { stats: { ultStart: 40 } }],
    ['Overclocked', '⚙️', '12% shorter cooldowns, and the first hit after a cast does +30%', { stats: { cdr: 12 }, powers: { castHit: 30 } }],
  ], [
    { id: 'watchers', name: 'Watchers', emoji: '🧿',
      desc: 'Three eyes open at the edge of the arena. In turn, each takes aim for 0.9s and fires a beam for 12.',
      city: { dmg: 0.3 }, cityDesc: '+30% damage.' },
    { id: 'reprise', name: 'Reprise', emoji: '🎼', foeOnly: true,
      desc: 'Nearly half its abilities go off a second time, a second later.',
      city: { dmg: 0.2, regen: 1 }, cityDesc: '+20% damage and 1 HP a second.' },
  ]),
  ...branch('blight', [
    ['Itching Spores', '🍄', 'Every 5 seconds, a hit sets its target alight for 15 over 3s', { powers: { ignite: 15 } }],
    ['Static Skin', '⚡', 'Casting an ability shocks the nearest foe for 6', { powers: { castZap: 6 } }],
    ['Burning Blood', '♨️', 'Being hit sets the nearest foe alight for 9 over 3s', { powers: { burnBack: 9 } }],
    ['Stinging Cloud', '🐝', 'Its cloud stings the nearest foe for 6 every 3 seconds', { powers: { bees: 6 } }],
    ['Wide Bloom', '🌼', '+20% splash and area radius', { stats: { splash: 20 } }],
    ['Contagious', '☣️', 'Damage over time deals 30% more and lasts 20% longer', { stats: { dotDmg: 30, dotDur: 20 } }],
  ], [
    { id: 'eruption', name: 'Eruption', emoji: '🌋',
      desc: 'Every 6s three patches of floor light up, one of them under its target. They erupt 1.1s later for 22.',
      city: { trail: true, dmg: 0.1 }, cityDesc: '+10% damage, and the ground burns behind you.' },
    { id: 'closingRing', name: 'Closing Ring', emoji: '⭕', foeOnly: true,
      desc: 'A ring of thorns closes in over 45 seconds. Standing outside it costs 8 HP a second.',
      city: { slowOnHit: 0.6 }, cityDesc: 'Your hits slow husks by 40%.' },
  ]),
  ...branch('vital', [
    ['Steady Pulse', '💓', '+1.5 HP a second', { stats: { regen: 1.5 } }],
    ['Red Thirst', '🩹', 'Heals 6% of damage dealt', { stats: { lifesteal: 6 } }],
    ['Deep Roots', '🌱', '+25% healing received, +1 HP a second', { stats: { heal: 25, regen: 1 } }],
    ['Fat Reserves', '🫀', 'Healing past full health becomes shield, up to 40', { powers: { overheal: 40 } }],
    ['Second Heart', '❤️', 'Twice a fight, falling below 40% HP heals 35', { powers: { secondHead: 35 } }],
    ['Wellspring', '⛲', '+40 HP, +2.5 HP a second', { stats: { maxHp: 40, regen: 2.5 } }],
  ], [
    { id: 'heartroot', name: 'Heartroot', emoji: '🌳',
      desc: 'Every 15s it plants a beating root that heals it 1.5% of its health a second. Stand on a root for a second to tear it out.',
      city: { regen: 3 }, cityDesc: '3 HP a second.' },
    { id: 'chrysalis', name: 'Chrysalis', emoji: '🐛',
      desc: 'The first time it dies, it wraps itself in a cocoon with 35% health. Break it within 5 seconds, or it hatches at 60% and hits 20% harder.',
      city: { hp: 0.5 }, cityDesc: '+50% max health.' },
  ]),
  ...branch('hide', [
    ['Thick Skin', '🐘', '+40 HP', { stats: { maxHp: 40 } }],
    ['Scales', '🐉', '10% less damage taken', { stats: { armor: 10 } }],
    ['Padding', '🧸', '+40 HP, and every hit taken does 2 less', { stats: { maxHp: 40 }, powers: { flat: 2 } }],
    ['Bone Plates', '🛡️', 'Every 10 seconds, readies a block for one hit', { powers: { plate: 10 } }],
    ['Scar Tissue', '🪨', '1% less damage taken every 4 seconds, up to 20%', { powers: { harden: 20 } }],
    ['Mountain Heart', '⛰️', '+80 HP, 8% less damage taken', { stats: { maxHp: 80, armor: 8 } }],
  ], [
    { id: 'carapace', name: 'Carapace', emoji: '🐢',
      desc: 'Wears four shell plates and takes 45% less damage while any are left. Break all four and it takes 30% more for 4.5s. They grow back after 11s.',
      city: { hp: 0.4, thorns: 0.25 }, cityDesc: '+40% max health, and husks that hurt you take a quarter of it back.' },
    { id: 'quake', name: 'Quake', emoji: '💥',
      desc: 'Every 8s it slams the ground. Two rings roll outward for 16 each, slowing whoever they catch. Each ring has a gap to slip through.',
      city: { hp: 0.2, pulse: true }, cityDesc: '+20% max health, and you erupt every 3 seconds.' },
  ]),
  graft('brawn', 'swift', 'Ambusher', '🐆', 'After 3s without landing a hit, the next is a crit with +40% damage', { powers: { ambush: 40 } }),
  graft('swift', 'mind', 'Time Thief', '⏱️', "Every 10 seconds, 2s drops off its cooldowns", { powers: { clock: 2 } }),
  graft('mind', 'blight', 'Bad Thoughts', '🕷️', 'Its ultimate leaves the nearest foe burning for 30 over 6s', { powers: { fallout: 30 } }),
  graft('blight', 'vital', 'Rot Eater', '🪱', 'Heals 40% of its damage over time', { powers: { dotSteal: 40 } }),
  graft('vital', 'hide', 'Regrowth', '🌿', 'After 4s without being hit, shield grows back to 35', { powers: { shieldRegrow: 35 } }),
  graft('hide', 'brawn', 'Hard Headed', '🐏', '+30 shield HP, and +18% damage while it has shield', { stats: { shieldHp: 30 }, powers: { shieldDamage: 18 } }),
  {
    id: 'core-apex', name: 'Apex Form', emoji: '👑', branch: 'brawn', tier: 6, cost: 4, needs: [], capstone: 'apex',
    desc: 'At half health it transforms: +25% damage, +15% speed, and its capstones come round 25% sooner. Needs any two capstones.',
    city: { dmg: 0.25, speed: 0.15, hp: 0.25 }, cityDesc: '+25% damage, +15% speed, +25% max health.',
  },
];

/**
 * MEGA mutations. Each is one ordinary capstone, much stronger (`MutationKit` reads `mega` for how), with a stat growth
 * to match. They belong to no tree and `rollMutations` cannot reach them: Harvest's quest bounties (`src/quests/`) wear them.
 */
export type MegaId = 'mega-juggernaut' | 'mega-crosscut' | 'mega-watchers' | 'mega-eruption' | 'mega-heartroot' | 'mega-quake';
export const MEGA_COST = 10;
const mega = (id: MegaId, branch: MutationBranch, name: string, emoji: string, capstone: CapstoneId, desc: string, effect: CharmEffect): MutationNode => ({
  id, name: `MEGA ${name}`, emoji, desc, effect, branch, tier: 7, cost: MEGA_COST, needs: [], capstone, foeOnly: true, mega: true,
});
export const MEGA_NODES: MutationNode[] = [
  mega('mega-juggernaut', 'brawn', 'Juggernaut', '🐗', 'juggernaut',
    'Charges three times in a row, 42 each, and is winded only after the last. +25% damage, +120 HP.', { stats: { damage: 25, maxHp: 120 } }),
  mega('mega-crosscut', 'swift', 'Crosscut', '⚔️', 'crosscut',
    'Every 6s it slashes past its target three times. Each cut hangs in the air, then goes off for 28. +25% speed, +80 HP.', { stats: { speed: 25, maxHp: 80 } }),
  mega('mega-watchers', 'mind', 'Watchers', '🧿', 'watchers',
    'Six eyes open around the arena and three fire at once, 20 a beam. 25% shorter cooldowns, +80 HP.', { stats: { cdr: 25, maxHp: 80 } }),
  mega('mega-eruption', 'blight', 'Eruption', '🌋', 'eruption',
    'Every 4s eight patches of floor light up and erupt for 32. +50% damage over time, +80 HP.', { stats: { dotDmg: 50, maxHp: 80 } }),
  mega('mega-heartroot', 'vital', 'Heartroot', '🌳', 'heartroot',
    'Every 7s it plants a beating root, up to six, each healing it 1% of its health a second. Tear them out. +150 HP.', { stats: { maxHp: 150 } }),
  mega('mega-quake', 'hide', 'Quake', '💥', 'quake',
    'Every 6s it slams the ground and five rings roll out, 24 each, their gaps never lining up. 15% less damage taken, +120 HP.', { stats: { armor: 15, maxHp: 120 } }),
];

const NODE_BY_ID = new Map([...MUTATION_NODES, ...MEGA_NODES].map((n) => [n.id, n]));
export const getMutation = (id: string): MutationNode | undefined => NODE_BY_ID.get(id);
export const APEX_ID = 'core-apex';
export const mutationColor = (n: MutationNode): number => (n.id === APEX_ID ? 0xffe08a : getBranch(n.branch).color);

const capstonesIn = (ids: Iterable<string>): number =>
  [...ids].filter((id) => id !== APEX_ID && NODE_BY_ID.get(id)?.capstone).length;

/** Can `n` be grown by a body that already has `owned`? */
export function canGrow(n: MutationNode, owned: ReadonlySet<string>): boolean {
  if (owned.has(n.id)) return false;
  if (n.id === APEX_ID) return capstonesIn(owned) >= 2;
  if (n.needs.length === 0) return true;
  return n.any ? n.needs.some((id) => owned.has(id)) : n.needs.every((id) => owned.has(id));
}

/** What a build costs: its mutation level. */
export const mutationLevel = (ids: Iterable<string>): number =>
  [...ids].reduce((sum, id) => sum + (NODE_BY_ID.get(id)?.cost ?? 0), 0);

export const MAX_MUTATION_LEVEL = MUTATION_NODES.reduce((n, m) => n + m.cost, 0);

/** Drop anything whose roots are gone (after a node is refunded, or a stale id is loaded). */
export function pruneMutations(ids: Iterable<string>): string[] {
  const left = new Set([...ids].filter((id) => NODE_BY_ID.has(id)));
  const kept = new Set<string>();
  for (let grew = true; grew;) {
    grew = false;
    for (const id of left) {
      if (!canGrow(NODE_BY_ID.get(id)!, kept)) continue;
      kept.add(id); left.delete(id); grew = true;
    }
  }
  return [...kept];
}

export interface RollOptions {
  /** Grow mostly along this branch. Default: one at random. */
  lean?: MutationBranch;
  /** Only nodes a player's own body can carry. */
  forPlayer?: boolean;
  /** Start from this build rather than from nothing. */
  from?: Iterable<string>;
}

const shortestTip = (b: MutationBranch, side: 'a' | 'b', cap: string): string[] =>
  [`${b}-1`, `${b}-2${side}`, `${b}-3${side}`, `${b}-4`, cap];
const TIP_COST = 8;

/**
 * A random build worth `level`. It picks a main branch and climbs it to a capstone as soon as the level
 * allows, then a second one, so high levels read as "a Quake that also has a Frenzy" rather than as
 * confetti; whatever is left is scattered, favouring those two branches and the grafts between them.
 */
export function rollMutations(level: number, rng: () => number = Math.random, opts: RollOptions = {}): string[] {
  const owned = new Set(pruneMutations(opts.from ?? []));
  let budget = Math.max(0, Math.round(level)) - mutationLevel(owned);
  const pick = <T>(list: T[]): T => list[Math.floor(rng() * list.length)];
  const allowed = (n: MutationNode): boolean => !opts.forPlayer || !n.foeOnly;
  const grow = (id: string): void => {
    const n = NODE_BY_ID.get(id)!;
    if (owned.has(id) || n.cost > budget || !canGrow(n, owned)) return;
    owned.add(id);
    budget -= n.cost;
  };

  const order = MUTATION_BRANCHES.map((b) => b.id);
  const main = opts.lean ?? pick(order);
  const second = pick(order.filter((b) => b !== main));
  for (const b of [main, second]) {
    if (budget < TIP_COST) break;
    const caps = MUTATION_NODES.filter((n) => n.branch === b && n.tier === 5 && allowed(n));
    if (caps.length === 0) continue;
    for (const id of shortestTip(b, pick(['a', 'b'] as const), pick(caps).id)) grow(id);
  }
  while (budget > 0) {
    const open = MUTATION_NODES.filter((n) => n.cost <= budget && allowed(n) && canGrow(n, owned));
    if (open.length === 0) break;
    const weigh = (n: MutationNode): number => {
      if (n.id === APEX_ID) return 8;
      const base = n.branch === main || n.graft === main ? 5 : n.branch === second || n.graft === second ? 2.5 : 0.6;
      return base * (n.capstone ? 1.5 : 1);
    };
    let r = rng() * open.reduce((s, n) => s + weigh(n), 0);
    grow((open.find((n) => (r -= weigh(n)) <= 0) ?? open[open.length - 1]).id);
  }
  return [...owned];
}

/** Everything in a build that is plain numbers, for `CharmsKit`. */
export const mutationEffects = (ids: Iterable<string>): CharmEffect[] =>
  [...ids].flatMap((id) => { const e = NODE_BY_ID.get(id)?.effect; return e ? [e] : []; });

export const mutationCapstones = (ids: Iterable<string>): CapstoneId[] =>
  [...ids].flatMap((id) => { const c = NODE_BY_ID.get(id)?.capstone; return c ? [c] : []; });

/** The capstones in a build that are the MEGA kind. */
export const megaCapstones = (ids: Iterable<string>): CapstoneId[] =>
  [...ids].flatMap((id) => { const n = NODE_BY_ID.get(id); return n?.mega ? [n.capstone!] : []; });

/** Nodes sorted for reading: the big ones first. */
export const sortedBuild = (ids: Iterable<string>): MutationNode[] =>
  [...ids].flatMap((id) => NODE_BY_ID.get(id) ?? []).sort((a, b) => b.tier - a.tier || a.id.localeCompare(b.id));

/** One line for a card: the level, then its `show` biggest nodes. */
export function mutationLabel(ids: readonly string[], show = 2): string {
  if (ids.length === 0) return 'no mutations';
  return [`🧬 mutation ${mutationLevel(ids)}`, ...sortedBuild(ids).slice(0, show).map((n) => `${n.emoji} ${n.name}`)].join('  ');
}

/** Shards for a win are multiplied by this: 7% a level, and 15% more for each capstone. */
export const mutationRewardMult = (ids: Iterable<string>): number => {
  const list = [...ids];
  return 1 + 0.07 * mutationLevel(list) + 0.15 * mutationCapstones(list).length;
};

/** Seeded, so a scripted fight always meets the same body. */
export function seededRng(seed: string | number): () => number {
  let a = typeof seed === 'number' ? seed >>> 0 : 2166136261;
  if (typeof seed === 'string') for (let i = 0; i < seed.length; i++) a = Math.imul(a ^ seed.charCodeAt(i), 16777619) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** What the quick-play menu has set up for the next fight. Cleared whenever the menu opens. */
export const chosenMutations = new Set<string>();
