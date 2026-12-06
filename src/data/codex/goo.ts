import { ElementCodex } from '../AbilityCodex';

/**
 * Slime (id `goo` — `slime` is Venom) — a blobby caretaker of three slimes.
 *
 * Verified against `src/elements/goo.ts` and `kits/GooKit.ts`; every number is a constant at the
 * top of the kit. No upgrades, mastery or perks yet.
 */
const goo: ElementCodex = {
  identity:
    'A blobby caretaker who fights through three slimes: Slammy the hammerhead, Sticky the honey-drip and '
    + 'Stocky the cube. Send them out to slam, stick and swallow shots, feed them treats until they mutate, '
    + 'hide behind one, ride one into the fight — then make it rain slime.',

  passives: [
    {
      name: 'Slime Time',
      emoji: '🫧',
      basics:
        'Your three slimes wait in a queue, shown in the strip under your health bar. Drag them there to '
        + 'change the order. A slime that is out, shielding, riding or exhausted is skipped.',
      effects: [
        { tag: 'summon', label: 'Slammy', detail: 'Raises its hammer for 0.22s, then slams: 24 damage in 70px.' },
        { tag: 'control', label: 'Sticky', detail: 'A 62px puddle that slows 40% for 4.5s, and a trail on the way that slows 25% for 3s. Slows 30% for 1.5s on a direct bonk.' },
        { tag: 'utility', label: 'Stocky', detail: 'Puffs into a cube that swallows up to 8 enemy shots, then spits them back (4–26 damage each) when it gets home.' },
        { tag: 'damage', label: 'Bonk', detail: '5 damage to each enemy a slime passes through on the way out.' },
      ],
    },
    {
      name: 'Mutations',
      emoji: '🍬',
      basics:
        'A slime that eats a Slime Snack, or that you slide over while riding a mutated slime, mutates.',
      effects: [
        { tag: 'debuff', label: 'Frosty', detail: 'Hits slow 30% for 2s. Slammy shatters a slowed enemy\'s slows for +26 damage; Sticky\'s puddles slow 55% and last 60% longer; Stocky slows shots within 120px to 40% speed.' },
        { tag: 'damage', label: 'Fiery', detail: 'Hits deal 30% more and burn 4/s for 3s. Slammy leaves a 50px fire patch (6/s, 4s); Sticky\'s trail and puddle burn; Stocky\'s cube burns 6 every 0.5s on touch.' },
        { tag: 'summon', label: 'Friendly', detail: 'Splits into 3 bits 56px apart on arrival; each does 60% of the job at 72% of the reach, then they reform.' },
        { tag: 'buff', label: 'Furious', detail: 'Comes home twice as fast and sits only 1.5s; exhaustion capped at 5s; everything 40% bigger.' },
      ],
    },
  ],

  abilities: {
    'goo-launch': {
      basics:
        'Launch the first slime in the queue that is home. It flies to your cursor (or after a marked '
        + 'enemy), does its job, sits there 3 seconds, then hops home.',
      cast: 'Click. 0.35s cooldown. Needs a slime at home.',
      effects: [
        { tag: 'area', label: 'Reach', detail: 'Up to 520px; flies at 560 px/s, returns at 470 px/s.' },
      ],
    },
    'goo-snack': {
      basics:
        'Throw a slime treat. A slime of yours out in the field that catches it mutates at random. An '
        + 'enemy it hits is marked, and every slime you launch homes in on them.',
      cast: 'E. 5s cooldown. 480px.',
      effects: [
        { tag: 'buff', label: 'Mutate', detail: 'A random new mutation for 30s.' },
        { tag: 'debuff', label: 'Mark', detail: '4 damage; marked 8s — launched slimes chase them.' },
      ],
    },
    'goo-shield': {
      basics:
        'The next slime in the queue becomes a shield that soaks every hit until it breaks. Then it is '
        + 'exhausted for a while.',
      cast: 'R. 3s cooldown. Needs a slime at home.',
      effects: [
        { tag: 'shield', label: 'Shield', detail: '70 health (Friendly: 3 orbiting shields, 105 together). Exhausted 12s when it breaks (Furious: 5s).' },
        { tag: 'control', label: 'Slammy', detail: 'Slams enemies within 85px every 1.4s: 14 damage and a 0.7s stun.' },
        { tag: 'utility', label: 'Stocky', detail: 'Catches a shot within 56px every 5s and fires it back.' },
        { tag: 'control', label: 'Sticky', detail: 'A 50px puddle (40% slow, 3.5s) where you are hit, at most every 0.5s.' },
        { tag: 'debuff', label: 'Mutations', detail: 'Fiery burns your attacker 4/s for 3s; Frosty slows them 40% for 2.5s; Furious gives you +25% speed.' },
      ],
    },
    'goo-slide': {
      basics:
        'Hop on the next slime in the queue and slide forward on a slowing trail. Slimes of yours you run '
        + 'over come straight home — and catch the rider\'s mutation.',
      cast: 'F. 7s cooldown. Needs a slime at home.',
      effects: [
        { tag: 'movement', label: 'Slide', detail: '640 px/s for 0.62s (Furious: twice as fast for 0.37s, ramming enemies for 18).' },
        { tag: 'control', label: 'Trail', detail: '35% slow for 3.5s (Sticky: 50% for 5s; Frosty: 65%; Fiery: burns 6/s).' },
        { tag: 'damage', label: 'Slammy', detail: 'Pounds the floor every 0.23s: 9 damage in 55px.' },
        { tag: 'shield', label: 'Stocky', detail: 'You take 50% less damage while sliding.' },
        { tag: 'buff', label: 'Pick-up', detail: 'Slimes run over gain the rider\'s mutation for 20s. Friendly brings two outriders with their own trails.' },
      ],
    },
    'goo-rain': {
      basics:
        'Fifty slimes of every kind fall from the sky, most of them around your foe. After 3 seconds '
        + 'they hop back to you and are gone.',
      cast: 'Q. Charged ultimate.',
      effects: [
        { tag: 'damage', label: 'Slammies', detail: '9 damage in 46px where each lands.' },
        { tag: 'control', label: 'Stickies', detail: '40px puddles, 35% slow for 3s.' },
        { tag: 'utility', label: 'Stockies', detail: 'Little cubes that swallow enemy shots until they leave.' },
        { tag: 'area', label: 'Spread', detail: '32 land within 170px of your foe; 18 anywhere in the arena.' },
      ],
    },
  },
};

export default goo;
