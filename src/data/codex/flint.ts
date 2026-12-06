import { ElementCodex } from '../AbilityCodex';

/**
 * Flint — a flaming-hot fire-starter in a flint mask.
 *
 * Verified against `src/elements/flint.ts` and `kits/FlintKit.ts`; every number is a constant at
 * the top of the kit. No upgrades, mastery or perks yet.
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
    },
    'flint-fractile': {
      basics:
        'Throw a large flint shard. It bursts into 3 smaller shards three times along its flight, and each of '
        + 'those splits into 3 once more. If the big shard hits someone, every burst left goes off right there.',
      cast: 'R, along the aim. 7s cooldown.',
      effects: [
        { tag: 'damage', label: 'Shards', detail: 'Big 8, each of 9 mids 4, each of 27 smalls 2.' },
        { tag: 'dot', label: 'Burn', detail: 'Every shard lights a 5s burn or stokes +0.5s.' },
      ],
    },
    'flint-refine': {
      basics:
        'Strike flint on steel in a shower of sparks. Your next thrown shard lights a hotter burn — stacks up '
        + 'to 3 times, and a refined Fractile passes the heat to every shard it breaks into. But 15% of strikes '
        + 'set you on fire. While you burn, any enemy that hurts you gets +2s on their own burn.',
      cast: 'F. 1.8s cooldown. Up to 3 stacks (sparks on your mask).',
      effects: [
        { tag: 'buff', label: 'Refine', detail: 'Next shard burns 5 / 7 / 10 a second.' },
        { tag: 'cost', label: 'Backfire', detail: '15%: you burn for 5/s for 3s.' },
        { tag: 'utility', label: 'Retaliation', detail: 'Hurt while burning: the attacker\'s burn +2s.' },
      ],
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
    },
  },
};

export default flint;
