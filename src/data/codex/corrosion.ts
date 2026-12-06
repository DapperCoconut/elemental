import { ElementCodex } from '../AbilityCodex';

/**
 * Corrosion — a deep-sea diver in rusted, barnacled armour, a giant anchor following on a chain.
 *
 * Numbers come from the constants at the top of `kits/CorrosionKit.ts`. No upgrades, mastery or perks yet.
 */
const corrosion: ElementCodex = {
  identity:
    'A deep-sea diver in old riveted armour, crusted with barnacles and rust, dragging a giant anchor on a chain. '
    + 'A rusted bar picks one of the enemy\'s abilities, and everything he does jams, rusts or turns that ability '
    + 'against them.',

  passives: [
    {
      emoji: '🤿',
      name: 'Scuba Armor',
      basics: 'The diving armour shrugs off every debuff: stuns, slows, roots, damage over time and ability locks.',
      effects: [
        { tag: 'shield', label: 'Immune', detail: 'Every debuff lasts 0s on you.' },
      ],
    },
    {
      emoji: '⚙️',
      name: 'Rusted Bar',
      basics:
        'A rusted bar at the top of the screen picks one of the enemy\'s abilities: E, R, F or Q, never Click. Wild '
        + 'Current, Rust, Misfire and Minefield all act on that selected ability.',
      effects: [
        { tag: 'debuff', label: 'Selected', detail: '1 of their 4: E, R, F or Q.' },
      ],
    },
    {
      emoji: '⚓',
      name: 'Anchored',
      basics:
        'The anchor trails behind you on a chain with real momentum, and you move a little slower. Swung fast, it '
        + 'hurts whatever it slams into. Stopping after a run flings it forward and tugs you along; running small '
        + 'circles winds it up into a wild swing.',
      effects: [
        { tag: 'debuff', label: 'Weight', detail: 'Chain 74 long. You move at 88% speed.' },
        { tag: 'damage', label: 'Slam', detail: 'Above about 170 speed: speed × 0.04 damage (up to 28) and knockback.' },
      ],
    },
  ],

  abilities: {
    'crs-current': {
      basics:
        'Hold and drag to draw a line, then release: a wave of brackish water runs along it, hurting and pushing '
        + 'enemies along the flow. Each hit weakens the enemy\'s selected ability. The wave pushes you a little and '
        + 'your anchor a lot.',
      cast: 'Hold Click and drag (up to 440 long), release to send the wave.',
      effects: [
        { tag: 'damage', label: 'Wave', detail: '9 damage and a push along the line.' },
        { tag: 'debuff', label: 'Corrode', detail: 'Each hit: their selected ability deals 1% less damage, up to 50%.' },
      ],
    },
    'crs-rust': {
      basics:
        'Hold E for a wheel of five rusts and pick one. It goes on the enemy\'s selected ability and fires every time '
        + 'they use it.',
      cast: 'Hold E, pick a rust, release. Lasts 24s.',
      effects: [
        { tag: 'damage', label: 'Destroy', detail: 'A water burst around them hits everything nearby except them and you, and sets off your sea mines. Fires every use for 24s.' },
        { tag: 'debuff', label: 'Purify', detail: 'Strips 100% of their buffs.' },
        { tag: 'control', label: 'Lockdown', detail: '1s stun. Cancels dashes.' },
        { tag: 'debuff', label: 'Drain', detail: 'Their ultimate charge and shields drop 10%.' },
        { tag: 'debuff', label: 'Breaker', detail: 'Every other ability\'s cooldown goes up 0.5s.' },
      ],
    },
    'crs-misfire': {
      basics:
        'The enemy instantly uses their selected ability, aimed somewhere random, and it goes on a longer cooldown. '
        + 'If it was not ready, its cooldown starts over, longer. Rust on that ability fires too.',
      cast: 'R.',
      effects: [
        { tag: 'control', label: 'Misfire', detail: 'Forced cast at a random aim; cooldown ×1.2.' },
        { tag: 'debuff', label: 'Not ready', detail: 'Cooldown restarts at ×1.2.' },
      ],
    },
    'crs-mines': {
      basics:
        'Scatter sea mines around the arena, never right on the enemy. A mine explodes when the enemy touches it, '
        + 'when your anchor hits it, or when the enemy\'s selected ability hits it.',
      cast: 'F.',
      effects: [
        { tag: 'summon', label: 'Mines', detail: '8 per cast, up to 16 at once. Last 30s.' },
        { tag: 'damage', label: 'Blast', detail: '24 damage in radius 95.' },
      ],
    },
    'crs-mount': {
      basics:
        'Plant the anchor in the middle of the arena: a giant whirlpool whirls the enemy around, and your sea mines '
        + 'drift with it. When it stops, every enemy ability, Click included, is flung across the arena as a metal '
        + 'plate with its key on it. Each stays locked until they pick its plate up.',
      cast: 'Q. Charged ultimate.',
      effects: [
        { tag: 'control', label: 'Whirlpool', detail: '4.5s. 3 damage every 0.5s.' },
        { tag: 'debuff', label: 'Plates', detail: 'Each ability locked until its plate is picked up (20s at most).' },
        { tag: 'debuff', label: 'Dizzy', detail: '−25% move speed for 8s after.' },
      ],
    },
  },
};

export default corrosion;
