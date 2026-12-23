import { ElementCodex } from '../AbilityCodex';

/**
 * Gravity — reworked 2026-12-23: four tentacles for legs, a scythe that takes the weight off things,
 * and a jet.
 *
 * Verified against `src/elements/gravity.ts`, `kits/GravityKit.ts`, the gravity blocks of
 * `data/Upgrades.ts` and `data/Mastery.ts`, and the Quake perk in `data/Perks.ts`. Numbers here are
 * the ones the kit applies.
 */
const gravity: ElementCodex = {
  identity:
    'You never touch the floor. Four steel tentacles hold you up and carry you by stabbing their way '
    + 'across the arena, meteors fall where you point, and your scythe breaks them into rain and takes '
    + 'the weight off anyone it cuts. Then the tentacles fold into wings.',

  passives: [
    {
      emoji: '🐙',
      name: 'Bound',
      basics:
        'Four metal tentacles hold you just above the ground. You are hovering: melee swings pass '
        + 'under you and things lying on the floor do not hurt you. You cannot walk. Movement keys '
        + 'only sway you about 16px; you travel by planting tentacles with Gravity Pierce, and your '
        + 'body hangs in the middle of the four.',
      effects: [
        { tag: 'shield', label: 'Off the floor', detail: 'Melee and settled ground hazards miss you while the tentacles hold you.' },
        { tag: 'cost', label: 'No walking', detail: 'WASD sways you up to 16px from the middle of your tentacles.' },
        { tag: 'movement', label: 'Hauled along', detail: 'When a tentacle plants somewhere new, you are pulled to the new middle at up to 620 px/s.' },
      ],
      notes: [
        'High Gravity and similar effects switch the hovering off while they last.',
        'If something drags you more than 130px off your tentacles, they let go and plant round you again.',
      ],
    },
  ],

  abilities: {
    'grav-pierce': {
      basics:
        'Picks up one tentacle and thrusts it at the cursor, up to 240px, for 11 damage and a 32% slow '
        + 'for 1.2 seconds to every enemy along it. It plants where it lands, which pulls you that way. '
        + 'Each click uses the next tentacle of the four. 0.42s cooldown.',
      cast: 'Click at the cursor, or hold to keep thrusting.',
      effects: [
        { tag: 'damage', label: 'Thrust', detail: '11 damage to each enemy along the tentacle, 240px reach.' },
        { tag: 'control', label: 'Slow', detail: '32% slower for 1.2 seconds.' },
        { tag: 'movement', label: 'Travel', detail: 'Moves you about a quarter of the way per thrust; four thrusts in a line carry you the whole distance.' },
        { tag: 'utility', label: 'Availability', detail: '0.42s cooldown.' },
      ],
      upgrade: {
        basics: 'Moving in any direction, swaying included, stirs a purple wind 150px around you that pushes enemy shots the same way.',
        effects: [
          { tag: 'shield', label: 'Gravity Fields', detail: 'Enemy shots within 150px are pushed at 620 px/s² in your direction of movement, for 0.9s after you last moved.', requiresUpgrade: 'click' },
        ],
      },
    },

    'grav-meteor': {
      basics:
        'A meteor comes in at an angle onto the cursor. It takes 2.2 seconds to fall, with a reticle '
        + 'closing on the spot the whole time, then hits for 24 damage in an 80px circle. 0.8s cooldown.',
      cast: 'E, at the cursor.',
      effects: [
        { tag: 'damage', label: 'Impact', detail: '24 damage to everything within 80px of the mark.' },
        { tag: 'area', label: 'The fall', detail: '2.2 seconds from the cast to the impact.' },
        { tag: 'utility', label: 'Availability', detail: '0.8s cooldown.' },
      ],
      upgrade: {
        basics: 'The very middle of every impact deals 2.2× damage, and every meteor that lands sends out a wide shockwave for 6 damage.',
        effects: [
          { tag: 'damage', label: 'Requiem Point', detail: '2.2× damage in the middle third of the impact (27px for Meteor Fall, up to 60px for larger ones). Shards and airstrikes have one too.', requiresUpgrade: 'e' },
          { tag: 'area', label: 'Shockwave', detail: '6 damage out to 2.6× the impact radius, to enemies the impact itself missed. Shards and the massive meteor have none.', requiresUpgrade: 'e' },
        ],
      },
      notes: ['The Quake perk rolls a ridge from every impact.'],
    },

    'grav-reap': {
      basics:
        'A great purple scythe swings through everything within 180px in front of you for 16 damage. '
        + 'Enemies hit weigh nothing for 5 seconds: any hit after that sends them flying to the wall. '
        + 'Your own meteors in the air, or their marks, that the scythe passes through shatter into 7 '
        + 'widely scattered shards. 6s cooldown.',
      cast: 'R, toward the cursor.',
      effects: [
        { tag: 'damage', label: 'The swing', detail: '16 damage within 180px, about 70° to either side of your aim.' },
        { tag: 'control', label: 'Zero gravity', detail: '5 seconds. Any hit except damage over time throws them away from it at 1050 px/s until they reach a wall.' },
        { tag: 'damage', label: 'Shattered meteors', detail: 'Each meteor breaks into 7 shards: about 0.65–0.9s to fall, 11 damage in 42px each, scattered up to 174px from a normal meteor\'s mark.' },
        { tag: 'utility', label: 'Availability', detail: '6s cooldown.' },
      ],
      upgrade: {
        basics: 'Enemy summons and buildings in the swing are torn out of the ground and destroyed. The wrecks float for 12 seconds; reaping one, or using Gravity Slam, fires it.',
        effects: [
          { tag: 'summon', label: 'Harvest', detail: 'Destroys enemy summons and buildings in the swing. Up to 12 wrecks float up per swing and last 12 seconds.', requiresUpgrade: 'r' },
          { tag: 'damage', label: 'Launched wrecks', detail: 'Fired at 1150 px/s for 32 damage in a 58px blast, in the direction of the reap or the slam.', requiresUpgrade: 'r' },
        ],
      },
    },

    'grav-slam': {
      basics:
        'Grips the nearest enemy. The next direction you press (WASD) throws them that way at 1500 '
        + 'px/s; when they hit the wall they take 26 damage and are stunned for 0.6s. If you do not '
        + 'press one within 2 seconds the slam goes toward the cursor. 7s cooldown.',
      cast: 'F, then a movement key for the direction.',
      effects: [
        { tag: 'control', label: 'The throw', detail: '1500 px/s in the direction you press, for up to 1.4s or until the wall.' },
        { tag: 'damage', label: 'Into the wall', detail: '26 damage and a 0.6s stun on impact.' },
        { tag: 'utility', label: 'Availability', detail: '7s cooldown. 2 seconds to pick a direction before it uses the cursor.' },
      ],
      upgrade: {
        basics: 'An enemy slammed into a wall is held to it for 5 seconds. They walk along it like a floor and can only leave it by jumping.',
        effects: [
          { tag: 'control', label: 'Gravity Shift', detail: '5 seconds bound to that wall. Space jumps off it, about 80px out, and they fall straight back.', requiresUpgrade: 'f' },
        ],
      },
      notes: ['Enemies that cannot be knocked back take the 26 damage where they stand.'],
    },

    'grav-unbound': {
      basics:
        'Your tentacles fold round you into a jet for 8 seconds. It flies at the cursor and turns like '
        + 'an aircraft. Its guns fire at any enemy within 340px, every 2.5 seconds it calls an airstrike '
        + 'of 5 meteors one after another, it rams enemies who are off the ground for 40, and it fires '
        + 'rockets that bring them down at once.',
      cast: 'Q. Steer with the cursor, W to boost, S to brake. E, R and F still work.',
      effects: [
        { tag: 'movement', label: 'Flight', detail: 'About 540 px/s, turning up to 4.6 radians a second. Boosting adds roughly half again.' },
        { tag: 'damage', label: 'Guns', detail: '2 damage every 0.13s to the nearest enemy within 340px, slowing them 25% for 0.8s.' },
        { tag: 'damage', label: 'Airstrike', detail: 'Every 2.5s: 5 meteors 0.17s apart in a line through the nearest enemy, 14 damage in 58px each.' },
        { tag: 'damage', label: 'Ramming', detail: '40 damage to any enemy in the air you fly through, once a second each. Weightless enemies count.' },
        { tag: 'control', label: 'Gravity rockets', detail: 'Every 1.8s at an enemy in the air: 16 damage, and they cannot fly, hover or dash for 2.5 seconds.' },
        { tag: 'utility', label: 'Flight time', detail: '8 seconds.' },
      ],
      upgrade: {
        basics: 'The jet is red, 30% faster, calls 8 meteors a strike with shards round each one, and ends by crashing where your cursor is.',
        effects: [
          { tag: 'movement', label: 'Red Comet', detail: '30% faster.', requiresUpgrade: 'q' },
          { tag: 'damage', label: 'Bigger airstrikes', detail: '8 meteors instead of 5, each with 3 shards round it for 5 damage in 30px.', requiresUpgrade: 'q' },
          { tag: 'damage', label: 'Crash landing', detail: 'When time runs out: 60 damage within 150px of the cursor, and you are standing there.', requiresUpgrade: 'q' },
        ],
      },
      notes: ['Gravity Pierce cannot be used while you are flying.'],
    },
  },

  perks: {
    quake: {
      basics:
        'Every meteor impact also rolls a ridge: 12 damage to anything within 40px, consumed on the '
        + 'first fighter it reaches, throwing them at 80% of the ridge\'s own velocity and stunning them '
        + 'for 0.5 seconds. It rolls at 300 px/s along a randomly chosen horizontal or vertical axis for '
        + 'up to 3 seconds or until it leaves the arena. Shards, airstrikes and Apocalypse all count.',
      effects: [
        { tag: 'damage', label: 'The ridge', detail: '12 damage to anything within 40px of it. It is consumed on the first fighter it reaches.' },
        { tag: 'control', label: 'Knocked along it', detail: 'The victim is thrown at 80% of the ridge\'s own velocity and stunned for 0.5s.' },
        { tag: 'area', label: 'Travel', detail: 'Rolls at 300 px/s along one axis — horizontal or vertical, chosen at random per impact — for up to 3 seconds or until it leaves the arena.' },
      ],
    },
  },

  mastery: {
    'force-of-nature': {
      basics:
        'The first enemy shot that comes at you is caught and held behind you, still the same shot with '
        + 'everything it does. Right-click throws it at the cursor for 4× its damage. Gravity Reap splits '
        + 'it into five in a tight burst, each a third of that. You hold one at a time.',
      effects: [
        { tag: 'shield', label: 'The catch', detail: 'Any enemy shot within 115px that is heading toward you, one at a time.' },
        { tag: 'damage', label: 'Thrown back', detail: 'Right-click: 300% more damage, at 900 px/s.' },
        { tag: 'damage', label: 'Reaped', detail: '5 copies about 3° apart, each at a third of the boosted damage.' },
        { tag: 'cost', label: 'Between catches', detail: '1.5 seconds after a shot leaves before the next is caught.' },
      ],
      notes: ['Only real flying shots can be caught. Beams, blasts, melee and the shots some elements keep to themselves pass through.'],
    },
    apocalypse: {
      basics:
        'The first use plans a sky: a budget of 100 appears, Click places a meteor and the scroll wheel '
        + 'picks its size. Press again, run out, or wait 12 seconds, and they all fall. Every later use '
        + 'drops the same pattern centred on the cursor. Right-click plans a new one.',
      cast: 'Bindable to R, F or Q. 12s cooldown.',
      effects: [
        { tag: 'resource', label: 'Budget', detail: '100 to spend each time you plan. Repeating the pattern costs nothing more.' },
        { tag: 'damage', label: 'Sizes', detail: 'Cost 6: 42px, 12 damage · 10: 60px, 18 · 18: 85px, 28 · 30: 120px, 42 · 50: 170px, 64.' },
        { tag: 'damage', label: 'The massive one', detail: '110 damage to everything on screen but the corners, 2.6s to fall. It takes all 100 of the budget and 25 ultimate charge, every time it is dropped.' },
        { tag: 'area', label: 'The drop', detail: 'All meteors land about 1.5s after the press.' },
      ],
      notes: [
        'Right-click throws a held shot first, if Force of Nature has one.',
        'Parts of the pattern that would land outside the arena are skipped.',
      ],
    },
  },
};

export default gravity;
