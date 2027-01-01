import { ElementCodex } from '../AbilityCodex';

/**
 * Obsidian — an archer of black volcanic glass, and the obsidian eagle that circles the arena.
 *
 * Verified against `src/elements/obsidian.ts` and `kits/ObsidianKit.ts`; every number is a constant at
 * the top of the kit. Toned down, upgrades and mastery 2026-12-30.
 */
const obsidian: ElementCodex = {
  identity:
    'An archer of black volcanic glass with a carved bow. An eagle made of obsidian, its feathers glass shards, '
    + 'circles the edge of the arena and fights alongside them.',

  passives: [
    {
      emoji: '🦅',
      name: 'Eagle Eyed',
      basics:
        'Your eagle flies round the edge of the arena. Shoot it with an arrow and it catches the obsidian arrowhead in '
        + 'its beak; it can hold 3 shards. When an enemy comes near, it throws 3 shards at them for every shard it holds. '
        + 'Every eagle attack gets stronger with the shards it holds.',
      effects: [
        { tag: 'resource', label: 'Shards', detail: 'Up to 3 per eagle. Arrows that fly through the eagle are caught.' },
        { tag: 'damage', label: 'Guard', detail: 'An enemy within 140 of a stocked eagle: 3 shards per stored shard, 4 each. At most every 0.9s.' },
      ],
    },
  ],

  abilities: {
    'obsidian-arrow': {
      basics:
        'Loose an arrow with an obsidian head. Tap for a quick shot, or hold the click to pull back the bow: the longer '
        + 'you hold, the harder and faster the arrow flies. Shoot your eagle to give it a shard.',
      cast: 'Click (hold to draw). Full draw takes 1s. 0.45s between shots.',
      effects: [
        { tag: 'damage', label: 'Arrow', detail: '6 on a tap, up to 20 at full draw (and nearly twice as fast).' },
      ],
      upgrade: {
        basics:
          'Loaded Quiver: right click switches the arrowhead between scorching, shrapnel and trap. An eagle that catches one '
          + 'keeps what it does: the shards it throws and its claws burn, pierce or net.',
        effects: [
          { tag: 'dot', label: 'Scorching', detail: 'Burns for 2 every 0.5s for 3s (1.5s from an eagle). It does not stack.' },
          { tag: 'damage', label: 'Shrapnel', detail: '75% arrow damage, then 3 piercing shards: 1 each on a tap, 3 at full draw.' },
          { tag: 'control', label: 'Trap', detail: '80% arrow damage and a 130px square net for 2.5s: 40% slower inside. An eagle\'s is 84px. 3 nets at most.' },
        ],
      },
    },
    'obsidian-perch': {
      basics:
        'Every eagle stops where it is and shines a very thin cone of light (half a degree) toward the centre of the '
        + 'arena for 3 seconds. An enemy who walks into the light is marked with an eye. Your eagles swoop at marked '
        + 'enemies, and your arrows and shards that pass close to them bend onto them.',
      cast: 'E. 10s cooldown.',
      effects: [
        { tag: 'utility', label: 'Eye', detail: 'Lasts 5s. Your shots within 140 of a marked enemy home in.' },
        { tag: 'damage', label: 'Swoop', detail: '6, +2 per shard held. Every 1.8s per eagle while the target is marked.' },
      ],
      upgrade: {
        basics:
          'Falconry: walk into your own eagle\'s light and it comes down onto you. It guards, molts, swoops and slices from '
          + 'there. Become cuts round you without taking you anywhere.',
        effects: [
          { tag: 'buff', label: 'On your shoulder', detail: '6s. One eagle at a time.' },
          { tag: 'damage', label: 'Extra shards', detail: '2 with every arrow, 3 damage each.' },
        ],
      },
    },
    'obsidian-molt': {
      basics:
        'Every eagle stops in place and molts its outer layer of shards: three spinning arms of blades stream out from '
        + 'it for a couple of seconds. Every shard the eagle holds adds another maelstrom; the shards are spent.',
      cast: 'R. 12s cooldown.',
      effects: [
        { tag: 'damage', label: 'Maelstrom', detail: '2 per blade, three blades every 0.08s for 2s, per maelstrom. One enemy is cut at most once every 0.11s.' },
      ],
      upgrade: {
        basics:
          'Recall: shards that hit nobody stay where they came down, whichever ability threw them. While Molt recharges, press '
          + 'R again to call them home to the nearest eagle, through whoever is in the way.',
        effects: [
          { tag: 'utility', label: 'Left behind', detail: '4s on the floor, 60 shards at most. At most one Recall a second.' },
          { tag: 'damage', label: 'On the way back', detail: '2 per shard, up to 8 shards per enemy per Recall.' },
          { tag: 'resource', label: 'Restock', detail: 'Every 6 that get home give an eagle a shard, up to 2 per Recall.' },
        ],
      },
    },
    'obsidian-become': {
      basics:
        'Teleport to your eagle and get a short speed boost. The eagle appears where you stood and slices everyone '
        + 'nearby before flying back to its path. It slices harder for every shard it holds.',
      cast: 'F. 12s cooldown.',
      effects: [
        { tag: 'damage', label: 'Slice', detail: '8, +4 per shard held, to everyone within 110.' },
        { tag: 'buff', label: 'Speed', detail: '+25% for 2.5s.' },
      ],
      upgrade: {
        basics:
          'Animorph: you come out with wings. Perch throws a line of your own toward the cursor as well, and Molt sheds blades '
          + 'from you too. Shards you throw this way come back to you when recalled.',
        effects: [
          { tag: 'buff', label: 'Wings', detail: '6s: +12% speed, and puddles and other floor hazards do not touch you.' },
          { tag: 'utility', label: 'Your own line', detail: 'Ready after 0.35s, there for 3s. Marks for 8s and fires 6 shards, 3 damage each, once per enemy.' },
          { tag: 'damage', label: 'Your own molt', detail: 'Two blades every 0.1s for 1.5s, 2 damage each.' },
        ],
      },
    },
    'obsidian-watch': {
      basics:
        'Your eagle splits into 4 eagles that patrol the arena for 12 seconds. Each one perches, molts, swoops and '
        + 'guards on its own. They catch each other\'s thrown shards, and arrows are easier to land on them. Become '
        + 'takes you to the eagle farthest from the enemy and sends every eagle to slash where you stood.',
      cast: 'Q. Charged ultimate.',
      effects: [
        { tag: 'summon', label: 'Eagles', detail: '4 eagles for 12s, spread evenly round the arena. Each does 65% of the usual damage.' },
        { tag: 'utility', label: 'Catching', detail: 'Catch range 52 instead of 32; guard shards can be caught by other eagles.' },
      ],
      upgrade: {
        basics:
          'Divebomb: when the time is up the extra eagles do not fade. Each dives at the nearest enemy and bursts.',
        effects: [
          { tag: 'damage', label: 'Burst', detail: '7 within 62, and 8 shards of 2 damage, of which 3 can hit the same enemy. Three eagles, one after another.' },
          { tag: 'utility', label: 'Dodging it', detail: 'They stop turning in the last 130px.' },
        ],
      },
    },
  },

  mastery: {
    'crows-cry': {
      basics:
        'You wear a crow mask of obsidian, and see a weak spot on the edge of every enemy: a red crack that moves about. A '
        + 'shot that strikes it does more. Molt throws the mask off.',
      effects: [
        { tag: 'damage', label: 'Weak spot', detail: '+50% from any arrow or shard that lands on it. It covers about a sixth of the way round.' },
        { tag: 'utility', label: 'It moves', detail: 'Every 5s, and at once when an arrow strikes it.' },
        { tag: 'damage', label: 'Unmasked', detail: 'Molt fires 7 shards at your cursor, 4 damage each. No mask and no weak spots for 20s.' },
      ],
    },
    'obsidian-brood': {
      basics:
        'Every eagle becomes 3 small birds of prey. They circle you until an arrow lands, then attack whoever is near that '
        + 'spot. A miss sends them to the wall. They cannot catch arrows.',
      cast: 'C. 12s, 22s cooldown.',
      effects: [
        { tag: 'summon', label: 'Pecks', detail: '3 damage about once a second per bird, for 3s, within 130 of the arrow.' },
        { tag: 'buff', label: 'Perch', detail: 'Twice as fast on marked enemies for 4s. It marks nobody.' },
        { tag: 'damage', label: 'Molt', detail: 'Two thin streams for 1.2s, 2 damage a blade.' },
        { tag: 'utility', label: 'Become', detail: 'Swaps you with the flock: 6 damage within 80 of where you stood.' },
      ],
    },
  },
};

export default obsidian;
