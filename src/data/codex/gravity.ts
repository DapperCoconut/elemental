import { ElementCodex } from '../AbilityCodex';

/**
 * Gravity — revamped 2026-12-18: a field that steals shots, weights that wind up tension, and
 * meteors.
 *
 * Verified against `src/elements/gravity.ts`, `kits/GravityKit.ts`, the gravity block of
 * `data/Upgrades.ts` and the Quake perk in `data/Perks.ts`. Numbers here are the ones the kit
 * applies.
 */
const gravity: ElementCodex = {
  identity:
    'A purple well that takes the enemy\'s own shots and spins them round you, weights you hang on '
    + 'yourself to wind up tension, and rocks from the sky. The more tension you carry, the more of '
    + 'their fire the field steals — and at the top of the bar the whole sky is yours to drop.',

  passives: [
    {
      emoji: '🌌',
      name: 'Natural Field',
      basics:
        'A purple field surrounds you. Every enemy shot that enters it has a 25% chance to stop dead '
        + 'and start orbiting you — the real shot, with everything it does. An orbiting shot hits '
        + 'any enemy who touches it, and blocks any enemy shot that runs into it; either way it is '
        + 'used up. Enemies inside the field move 15% slower. Everything grows with tension: at a '
        + 'full bar the field is 215px wide, steals 50% of shots, holds 12 of them and slows by 30%.',
      effects: [
        { tag: 'area', label: 'The field', detail: '130px radius at no tension, growing to 215px at full tension.' },
        { tag: 'shield', label: 'Stealing shots', detail: 'Each enemy shot rolls once as it enters: 25% chance to be caught, rising to 50% at full tension.' },
        { tag: 'summon', label: 'The orbit', detail: 'Caught shots circle you at 46–76px. Up to 6 at a time, 12 at full tension; past the cap nothing more is caught.' },
        { tag: 'damage', label: 'Their own fire', detail: 'An orbiting shot that touches an enemy hits them with 100% of its own damage and its own effects, then is gone.' },
        { tag: 'shield', label: 'A screen', detail: 'An enemy shot that hits an orbiting one within 14px destroys both.' },
        { tag: 'control', label: 'Heavy air', detail: 'Enemies inside the field move 15% slower, 30% at full tension.' },
      ],
      notes: [
        'Only real flying shots can be caught. Beams, blasts, melee and the shots some elements keep to themselves pass through the field.',
        'Gravity Slam (R) fires the whole orbit at once.',
      ],
    },
  ],

  abilities: {
    'grav-meteor': {
      basics:
        'A meteor comes in at an angle onto the cursor. It takes 2.2 seconds to fall — a target '
        + 'reticle closes on the spot the whole time — then hits for 24 damage in an 80px circle and '
        + 'leaves a scorched crater. 0.8s cooldown.',
      cast: 'Click, at the cursor.',
      effects: [
        { tag: 'damage', label: 'Impact', detail: '24 damage to everything within 80px of the mark.' },
        { tag: 'area', label: 'The fall', detail: '2.2 seconds from the click to the impact.' },
        { tag: 'utility', label: 'Availability', detail: '0.8s cooldown.' },
      ],
      upgrade: {
        basics: 'Holding Click calls one more meteor every second, landing up to 50px either side of the cursor.',
        effects: [
          { tag: 'summon', label: 'Meteor Storm', detail: 'One extra meteor every 1 second while Click is held, scattered up to 50px from the cursor. Same 24 damage, 80px, 2.2s fall.', requiresUpgrade: 'click' },
        ],
      },
      notes: ['The Quake perk rolls a ridge from every impact.'],
    },

    'grav-crumple': {
      basics:
        'A blast of gravity at the cursor, 115px across. Enemies caught take 8 damage and are '
        + 'flattened for 3 seconds, moving 45% slower. Any of your own meteors still in the air over '
        + 'the blast shatter into 5 shards, which spread around where the meteor was going to land and '
        + 'fall in 0.65s for 11 damage each in 42px. 6s cooldown.',
      cast: 'E, at the cursor.',
      effects: [
        { tag: 'damage', label: 'The blast', detail: '8 damage to every enemy within 115px.' },
        { tag: 'control', label: 'Flattened', detail: '3 seconds at 55% movement speed.' },
        { tag: 'damage', label: 'Shattered meteors', detail: 'Each of your meteors still falling over the blast breaks into 5 shards: 0.65s fall, 11 damage in 42px each.' },
        { tag: 'utility', label: 'Availability', detail: '6s cooldown.' },
      ],
      upgrade: {
        basics: 'Meteors shatter into 8 shards, and each shard has a 15% chance to leave a magma pool.',
        effects: [
          { tag: 'damage', label: 'More shards', detail: '8 shards per shattered meteor instead of 5.', requiresUpgrade: 'e' },
          { tag: 'dot', label: 'Magma pools', detail: '15% chance per shard: a 35px pool for 8 seconds, 4 damage every 0.3s to enemies standing in it.', requiresUpgrade: 'e' },
        ],
      },
      notes: ['Cataclysm\'s meteors can be shattered too once they are falling — not while they are still waiting to drop.'],
    },

    'grav-slam': {
      basics:
        'Grips the nearest enemy. The next direction you move in (WASD) throws them that way at '
        + '1500 px/s; when they hit the wall they take 26 damage and are stunned for 0.6s. Every shot '
        + 'orbiting you is fired the same way at 1150 px/s with a purple trail, for 1.5× its damage. '
        + 'If you do not move within 2 seconds the slam goes toward the cursor. 7s cooldown.',
      cast: 'R, then a movement key for the direction.',
      effects: [
        { tag: 'control', label: 'The throw', detail: '1500 px/s in your next movement direction, for up to 1.2s or until the wall.' },
        { tag: 'damage', label: 'Into the wall', detail: '26 damage and a 0.6s stun on impact.' },
        { tag: 'damage', label: 'Release', detail: 'Every orbiting shot is fired the same way at 1150 px/s for 1.5× its damage.' },
        { tag: 'utility', label: 'Availability', detail: '7s cooldown. 2 seconds to pick a direction before it uses the cursor.' },
      ],
      upgrade: {
        basics: 'Where the enemy hits the wall, an anchor pins them for 3 seconds: they cannot get more than 150px away from it.',
        effects: [
          { tag: 'control', label: 'Gravity Anchor', detail: 'A 3-second tether on the impact spot; the enemy is held within 150px of it.', requiresUpgrade: 'r' },
        ],
      },
      notes: ['Enemies that cannot be knocked back take the 26 damage where they stand.'],
    },

    'grav-handicap': {
      basics:
        'Hangs a gravity weight on you, up to 3. Each weight makes you 12% slower and your cooldowns '
        + '15% longer, and builds 4 tension a second. Dodging drops every weight. Tension above 30% '
        + 'pays you back: at a full bar you move 30% faster and your cooldowns are 30% shorter. With '
        + 'no weights on, tension below full drains at 2 a second after 1.5s. 1.2s cooldown.',
      cast: 'F. Space (dodge) takes the weights off.',
      effects: [
        { tag: 'cost', label: 'Each weight', detail: '−12% movement speed and +15% cooldowns. Up to 3.' },
        { tag: 'resource', label: 'Tension', detail: '+4 tension per second per weight, out of 100.' },
        { tag: 'buff', label: 'Payout', detail: 'From 30 tension up: up to +30% movement speed and −30% cooldowns at 100.' },
        { tag: 'resource', label: 'Letting go', detail: 'Without weights, tension below 100 drains 2 per second after 1.5s. A full bar holds until you spend it.' },
        { tag: 'utility', label: 'Availability', detail: '1.2s cooldown.' },
      ],
      notes: ['The tension bar sits under the top health bar; the pips on its left are your weights.'],
    },

    'grav-cataclysm': {
      basics:
        'Only at full tension. Your tension becomes a budget: Click places a meteor at the cursor and '
        + 'the scroll wheel picks its size, from small (6 tension, 42px, 12 damage) to colossal (50 '
        + 'tension, 170px, 64 damage). Press Q again, run out of budget, or wait 10 seconds, and '
        + 'every placed meteor falls at once, 1.5 seconds later.',
      cast: 'Q at full tension, Click to place, scroll to resize, Q again to drop.',
      effects: [
        { tag: 'resource', label: 'Budget', detail: 'Needs 100 tension. Each meteor spends its size\'s cost.' },
        { tag: 'damage', label: 'Sizes', detail: '6 tension: 42px, 12 damage · 10: 60px, 18 · 18: 85px, 28 · 30: 120px, 42 · 50: 170px, 64.' },
        { tag: 'area', label: 'The drop', detail: 'All placed meteors fall together 1.5s after the drop (within 0.22s of each other).' },
        { tag: 'utility', label: 'Placement', detail: 'Up to 10 seconds; it drops by itself when the budget cannot pay for the smallest size.' },
      ],
      notes: ['Your Click does not throw ordinary meteors while you are placing.'],
    },
  },

  perks: {
    quake: {
      basics:
        'Every meteor impact also rolls a ridge: 12 damage to anything within 40px, consumed on the '
        + 'first fighter it reaches, throwing them at 80% of the ridge\'s own velocity and stunning them '
        + 'for 0.5 seconds. It rolls at 300 px/s along a randomly chosen horizontal or vertical axis for '
        + 'up to 3 seconds or until it leaves the arena. Meteors, Meteor Storm rocks, Crumple shards '
        + 'and Cataclysm meteors all count.',
      effects: [
        { tag: 'damage', label: 'The ridge', detail: '12 damage to anything within 40px of it. It is consumed on the first fighter it reaches.' },
        { tag: 'control', label: 'Knocked along it', detail: 'The victim is thrown at 80% of the ridge\'s own velocity and stunned for 0.5s.' },
        { tag: 'area', label: 'Travel', detail: 'Rolls at 300 px/s along one axis — horizontal or vertical, chosen at random per impact — for up to 3 seconds or until it leaves the arena.' },
      ],
    },
  },
};

export default gravity;
