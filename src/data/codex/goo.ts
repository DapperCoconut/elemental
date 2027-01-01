import { ElementCodex } from '../AbilityCodex';

/**
 * Slime (id `goo` — `slime` is Venom) — a blobby caretaker of three slimes.
 *
 * Verified against `src/elements/goo.ts` and `kits/GooKit.ts`; every number is a constant at the
 * top of the kit. Upgrades and stronger mutations 2026-12-31. No mastery yet.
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
        { tag: 'debuff', label: 'Frosty', detail: 'Hits slow 45% for 2.5s, it lands in a ring of frost (58px) and flies on a trail of ice. Slammy shatters a slowed enemy\'s slows for +26 damage; Sticky\'s puddles slow 55% and last 60% longer; Stocky slows shots within 120px to 40% speed.' },
        { tag: 'damage', label: 'Fiery', detail: 'Hits deal 40% more and burn 7/s for 3s. It lands in a burst of flame (6 damage) and leaves fire where it flies. Slammy leaves a 50px fire patch (6/s, 4s); Sticky\'s puddle burns; Stocky\'s cube burns 6 every 0.5s on touch.' },
        { tag: 'summon', label: 'Friendly', detail: 'Splits into 3 bits on arrival; each does 65% of the job at 72% of the reach. Heals you 4 when it gets home.' },
        { tag: 'buff', label: 'Furious', detail: '40% bigger, hits 25% harder, bonks for triple and lands with an 8 damage stomp. Comes home twice as fast, sits half as long, and is exhausted 5s at most.' },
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
      upgrade: {
        effects: [
          { tag: 'summon', label: 'Sparky', detail: 'Teleports to the spot, zapping everyone on the line for 5, then zaps three times (5 damage, 46px), blinking to the nearest enemy between zaps. Home at once, then recharges 2s.' },
          { tag: 'summon', label: 'Shreddy', detail: 'Latches onto the first enemy it touches (or one within 95px of where it sits) and saws for 2.6s: 3 damage every 0.26s.' },
          { tag: 'utility', label: 'Bench', detail: 'Two more slots. Drag slimes between the bench and the queue whenever they are home or asleep.' },
          { tag: 'buff', label: 'Benched', detail: 'Slammy: +10% damage. Sticky: hits slow 12% for 1s. Stocky: 10% less damage taken. Sparky: +12% speed. Shreddy: hits bleed 2/s for 2s. A sleeping slime gives nothing.' },
          { tag: 'utility', label: 'R, F and Q', detail: 'Sparky\'s shield teleports you out of a hit every 4s, and its slide is one instant blink that zaps for 14. Shreddy\'s shield saws anyone within 60px (4 every 0.35s), and its slide cuts for 16. Both join Slime Rain.' },
        ],
      },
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
      upgrade: {
        effects: [
          { tag: 'buff', label: 'Growing', detail: 'Up to +50% damage and shield health and +25% size after 24s in the Nursery. Fades over 40s once out.' },
          { tag: 'utility', label: 'Evolving', detail: 'A mutated slime evolves after 9s. Its mutation does not run out while it is in there, and lasts 30s after evolving.' },
          { tag: 'debuff', label: 'Glacial (Frosty)', detail: 'Slows 55%, freezes solid for 0.7s (once every 4s), shatters for +40.' },
          { tag: 'damage', label: 'Infernal (Fiery)', detail: 'Hits deal 60% more and burn 11/s; lands for 12.' },
          { tag: 'summon', label: 'Beloved (Friendly)', detail: 'Splits into 5 and heals you 8.' },
          { tag: 'buff', label: 'Berserk (Furious)', detail: '70% bigger, hits 45% harder, stomps for 14, exhausted 2.5s at most.' },
        ],
      },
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
      upgrade: {
        effects: [
          { tag: 'shield', label: 'Layers', detail: 'R again adds the next slime, up to three, each with its own 70 health. While there is room for another, R comes back after 1s. Hits break the outermost first; the tricks of all of them work together.' },
          { tag: 'control', label: 'King Slime', detail: 'With three layers: 15% slower, and any enemy within 62px takes 10 and is thrown back, at most once a second each.' },
        ],
      },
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
      upgrade: {
        effects: [
          { tag: 'control', label: 'Swallow', detail: 'A tap still slides. Held up to 1s, F throws the next slime: 8–18 damage and swallowed for 2–3.5s, slowed 40%.' },
          { tag: 'debuff', label: 'Who does what', detail: 'Sticky: slows 65%. Stocky: 45% bigger hitbox, +25% damage taken. Slammy: 0.45s stuns at random. Sparky: your slimes fly 70% faster and hit that enemy 40% harder. Shreddy: 4 damage every 0.3s.' },
          { tag: 'utility', label: 'Exhausted', detail: 'The slime that swallowed sleeps 8s when it gets home.' },
        ],
      },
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
      upgrade: {
        effects: [
          { tag: 'buff', label: 'Mutated', detail: 'Each slime gets a random mutation. Its landing burst, trail and split work at half strength; a slow is shattered for +8, and each Friendly one heals you 1.' },
        ],
      },
    },
  },
};

export default goo;
