import { ElementCodex } from '../AbilityCodex';

/**
 * Flint — a flaming-hot fire-starter in a flint mask.
 *
 * Verified against `src/elements/flint.ts` and `kits/FlintKit.ts`; every number is a constant at
 * the top of the kit. Upgrades and mastery 2026-12-31.
 */
const flint: ElementCodex = {
  identity:
    'A fire-starter behind an imposing flint mask. Light a burn, keep stoking it with every shard you '
    + 'throw, strike flint on steel to make the next one hotter — then cut them with Thermal Shock and '
    + 'make them take the whole burn at once.',

  passives: [
    {
      name: 'Arson',
      emoji: '🌶️',
      basics:
        'Every enemy you burn carries a heat counter over their head: a hot pepper that drains as the burn '
        + 'runs out, and a spice meter beside it that rises with how hot the burn is. A burn deals its damage '
        + 'every half second. Hitting a burning enemy stokes the burn longer, up to 15 seconds left.',
      effects: [
        { tag: 'dot', label: 'Burn', detail: '3/5/7/10 damage a second by Refining Fire level.' },
        { tag: 'utility', label: 'Heat counter', detail: 'Pepper = time left, spice meter = heat.' },
      ],
    },
  ],

  abilities: {
    'flint-starter': {
      basics: 'Launch a sharp, flaming flint shard forward. It lights a burn, or stokes one already lit.',
      cast: 'Click (hold to keep throwing). 0.45s cooldown.',
      effects: [
        { tag: 'damage', label: 'Shard', detail: '8 damage, 560px.' },
        { tag: 'dot', label: 'Burn', detail: '3/s for 5s; a burning enemy gets +1s instead.' },
      ],
      upgrade: {
        basics: 'Supreme Scorch: all the damage you deal, flames and attacks alike, burns health away for good.',
        effects: [
          { tag: 'debuff', label: 'Burned health', detail: 'Every point of health lost this way lowers how far they can heal by 1, for the rest of the fight. Black on the health bar.' },
          { tag: 'utility', label: 'Shields', detail: 'Damage a shield or extra health soaks burns nothing.' },
        ],
      },
    },
    'flint-hands': {
      basics:
        'Your hands become a blazing blur. For 6 seconds, holding Click throws a very rapid barrage of much '
        + 'weaker shards. They still light or stoke burns.',
      cast: 'E. 14s cooldown. Lasts 6s.',
      effects: [
        { tag: 'damage', label: 'Barrage', detail: 'A shard every 0.085s: 2 damage each.' },
        { tag: 'dot', label: 'Burn', detail: 'Lights a 3s burn, or stokes a lit one +0.3s per shard.' },
      ],
      upgrade: {
        basics: 'Acceleration: the barrage speeds up while you hold Click and ends in a burst toward your cursor.',
        effects: [
          { tag: 'buff', label: 'Speed', detail: 'From a shard every 0.085s to one every 0.045s over 2.5s. Letting go starts it over.' },
          { tag: 'damage', label: 'Burst', detail: '11 shards of 5 damage in a wide fan, 300px, when the 6s run out.' },
        ],
      },
    },
    'flint-striker': {
      basics:
        'Dash forward with your blade raking a fan of sparks off the floor. Everyone you run through is cut and '
        + 'set burning. If they were already burning you strike off them like steel: you gain a Refining Fire '
        + 'stack with no chance of catching fire, and the dash is ready again at once. The dash you get back '
        + 'cannot give you another, but it still gives the stack.',
      cast: 'R, along the aim. 7s cooldown.',
      effects: [
        { tag: 'movement', label: 'Dash', detail: '240px, straight through enemies.' },
        { tag: 'damage', label: 'Blade', detail: '14 damage, or 20 / 26 / 32 with 1 / 2 / 3 Refining Fire stacks.' },
        { tag: 'dot', label: 'Burn', detail: 'Lights a 5s burn, or stokes a lit one +1s.' },
        { tag: 'dot', label: 'Flame trail', detail: 'Only when refined. Lasts 4s: 3 damage every 0.5s, and a burn on anyone in it stays lit.' },
      ],
      upgrade: {
        basics: 'Flint Finisher: two flint blades slice across in front of you where the dash ends.',
        effects: [
          { tag: 'damage', label: 'Blades', detail: '16 damage within 95px in front.' },
          { tag: 'dot', label: 'Rekindle', detail: 'Every flame goes back to its full duration plus 3s, up to 15s left. An unlit enemy is set burning.' },
        ],
      },
    },
    'flint-refine': {
      basics:
        'Strike flint on steel in a shower of sparks. Your next shard or Firestriker lights a hotter burn — '
        + 'stacks up to 3 times. A refined Firestriker also hits harder and leaves a flame trail. But 15% of strikes '
        + 'set you on fire. While you burn, any enemy that hurts you gets +2s on their own burn.',
      cast: 'F. 1.8s cooldown. Up to 3 stacks (sparks on your mask).',
      effects: [
        { tag: 'buff', label: 'Refine', detail: 'Next shard or Firestriker burns 5 / 7 / 10 a second.' },
        { tag: 'cost', label: 'Backfire', detail: '15%: you burn for 5/s for 3s.' },
        { tag: 'utility', label: 'Retaliation', detail: 'Hurt while burning: the attacker\'s burn +2s.' },
      ],
      upgrade: {
        basics: 'Accelerant: every strike sets off a flaming blast around you, even with 3 stacks already.',
        effects: [
          { tag: 'damage', label: 'Blast', detail: '6 damage within 105px.' },
          { tag: 'dot', label: 'Faster flames', detail: 'Flames it hits tick 30% faster until they go out, up to 5 stacks (150%). Bars under the pepper count them.' },
        ],
      },
    },
    'flint-shock': {
      basics:
        'Slash all the way around you with a flaming blade. Every enemy it cuts is stunned for 1.5 seconds '
        + 'while molten lines break out across them — then they erupt, taking every second left on their burn '
        + 'at once. The burn is used up.',
      cast: 'Q. Charged ultimate.',
      effects: [
        { tag: 'damage', label: 'Slash', detail: '10 damage within 125px.' },
        { tag: 'control', label: 'Stun', detail: '1.5s.' },
        { tag: 'damage', label: 'Eruption', detail: '12 + all remaining burn damage.' },
      ],
      upgrade: {
        basics: 'Embers of Doom: the flames that were detonated catch again straight away.',
        effects: [
          { tag: 'dot', label: 'Embers', detail: 'Each burns again for 5s at 2 damage a second more than before, up to 16 a second.' },
        ],
      },
    },
  },

  mastery: {
    'midnight-vigil': {
      basics:
        'Two flaming spears rest crossed on your back. When a flame on an enemy is about to go out, one flies to them by itself and '
        + 'brings every flame on them back to its full duration, even one that goes out on the way.',
      effects: [
        { tag: 'utility', label: 'Trigger', detail: 'A flame with less than 1.2s left, at any distance. One spear at a time for each enemy.' },
        { tag: 'damage', label: 'Spear', detail: '8 damage.' },
        { tag: 'utility', label: 'Regrowth', detail: '15s each.' },
      ],
    },
    'flint-geomancy': {
      basics:
        'Change the colour of your flames: red, blue, green, purple, and round again. Flames already burning keep their colour, and '
        + 'each colour on an enemy burns by itself with its own heat and its own counter.',
      cast: 'C. 4s cooldown.',
      effects: [
        { tag: 'dot', label: 'Side by side', detail: 'Up to 4 flames on one enemy, each 3/5/7/10 a second by how refined it was.' },
        { tag: 'utility', label: 'Stoking', detail: 'Whatever makes one flame last longer does the same for all of them.' },
        { tag: 'damage', label: 'Thermal Shock', detail: 'Detonates every colour at once.' },
      ],
    },
  },
};

export default flint;
