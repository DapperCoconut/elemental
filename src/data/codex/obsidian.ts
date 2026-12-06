import { ElementCodex } from '../AbilityCodex';

/**
 * Obsidian — an archer of black volcanic glass, and the obsidian eagle that circles the arena.
 *
 * Verified against `src/elements/obsidian.ts` and `kits/ObsidianKit.ts`; every number is a constant at
 * the top of the kit. No upgrades, mastery or perks yet.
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
        { tag: 'damage', label: 'Guard', detail: 'An enemy within 140 of a stocked eagle: 3 shards per stored shard, 7 each.' },
      ],
    },
  ],

  abilities: {
    'obsidian-arrow': {
      basics:
        'Loose an arrow with an obsidian head. Tap for a quick shot, or hold the click to pull back the bow: the longer '
        + 'you hold, the harder and faster the arrow flies. Shoot your eagle to give it a shard.',
      cast: 'Click (hold to draw). Full draw takes 1s. 0.38s between shots.',
      effects: [
        { tag: 'damage', label: 'Arrow', detail: '9 on a tap, up to 26 at full draw (and nearly twice as fast).' },
      ],
    },
    'obsidian-perch': {
      basics:
        'Every eagle stops where it is and shines a very thin cone of light (half a degree) toward the centre of the '
        + 'arena for 3 seconds. An enemy who walks into the light is marked with an eye. Your eagles swoop at marked '
        + 'enemies, and your arrows and shards that pass close to them bend onto them.',
      cast: 'E. 8s cooldown.',
      effects: [
        { tag: 'utility', label: 'Eye', detail: 'Lasts 6s. Your shots within 180 of a marked enemy home in.' },
        { tag: 'damage', label: 'Swoop', detail: '8, +3 per shard held. Every 1.2s per eagle while the target is marked.' },
      ],
    },
    'obsidian-molt': {
      basics:
        'Every eagle stops in place and molts its outer layer of shards: three spinning arms of blades stream out from '
        + 'it for a couple of seconds. Every shard the eagle holds adds another maelstrom; the shards are spent.',
      cast: 'R. 10s cooldown.',
      effects: [
        { tag: 'damage', label: 'Maelstrom', detail: '3 per blade, three blades every 0.055s for 2.4s, per maelstrom.' },
      ],
    },
    'obsidian-become': {
      basics:
        'Teleport to your eagle and get a short speed boost. The eagle appears where you stood and slices everyone '
        + 'nearby before flying back to its path. It slices harder for every shard it holds.',
      cast: 'F. 9s cooldown.',
      effects: [
        { tag: 'damage', label: 'Slice', detail: '10, +6 per shard held, to everyone within 110.' },
        { tag: 'buff', label: 'Speed', detail: '+30% for 2.5s.' },
      ],
    },
    'obsidian-watch': {
      basics:
        'Your eagle splits into 4 eagles that patrol the arena for 15 seconds. Each one perches, molts, swoops and '
        + 'guards on its own. They catch each other\'s thrown shards, and arrows are easier to land on them. Become '
        + 'takes you to the eagle farthest from the enemy and sends every eagle to slash where you stood.',
      cast: 'Q. Charged ultimate.',
      effects: [
        { tag: 'summon', label: 'Eagles', detail: '4 eagles for 15s, spread evenly round the arena.' },
        { tag: 'utility', label: 'Catching', detail: 'Catch range 52 instead of 32; guard shards can be caught by other eagles.' },
      ],
    },
  },
};

export default obsidian;
