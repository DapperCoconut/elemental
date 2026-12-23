import { ElementCodex } from '../AbilityCodex';

/**
 * Shadow — remade 2026-12-18: a bar that fills on the enemy until their own shadow wakes and hunts
 * them, hidden traps, a sickness that doubles everything, and a minesweeper floor.
 *
 * Verified against `src/elements/shadow.ts` and `kits/ShadowKit.ts`. Shop upgrades came back
 * 2026-12-20 (Trap Haul, Bigger Traps, Dead Reckoning, Lunar Primer, Stifling Shade); no perks or
 * mastery. Numbers here are the ones the kit applies.
 */
const shadow: ElementCodex = {
  identity:
    'Shadow fills a purple bar on the enemy with every hit. The fuller it gets, the bigger and '
    + 'weaker they become, until their own shadow comes alive and follows them for the rest of '
    + 'the fight. Traps they cannot see, a bomb that makes them sick, a lantern that burns the '
    + 'shadowed, and a floor of hidden mines.',

  passives: [
    {
      emoji: '🕳️',
      name: 'Shadow Bar',
      basics:
        'Every Shadow attack fills a purple bar over the enemy. As it fills they swell into a dark '
        + 'cloud that is easier to hit (twice the hit radius at a full bar), they deal less damage '
        + '(half at a full bar) and every stun on them lasts longer (twice as long at a full bar). '
        + 'When the bar is full it empties, and their shadow comes alive. The bar fades by 3% a '
        + 'second once nothing has added to it for 1.2 seconds.',
      effects: [
        { tag: 'debuff', label: 'Bigger cloud', detail: 'Hit radius grows with the bar, up to 2× at 100%.' },
        { tag: 'debuff', label: 'Weaker hits', detail: 'Every 2% cuts their damage by 1%, to half at 100%.' },
        { tag: 'control', label: 'Longer stuns', detail: 'Any stun on them is stretched by the bar, up to 2× at 100%.' },
        { tag: 'utility', label: 'Fading', detail: '−3% a second after 1.2s without a gain. Shadow sickness stops it.' },
      ],
    },
    {
      emoji: '👤',
      name: 'Living Shadow',
      basics:
        'A full bar wakes the enemy\'s shadow. It follows them about 0.7 seconds behind, and when it '
        + 'catches up it winds up and rakes them for 14 damage, then waits 1.3 seconds. It never '
        + 'leaves. Each full bar after that wakes another one, a little further behind.',
      effects: [
        { tag: 'summon', label: 'The hunter', detail: 'Follows the victim\'s path 0.7s behind (+0.16s for each extra shadow), up to 280 px/s.' },
        { tag: 'damage', label: 'Rake', detail: '14 damage after a 0.35s wind-up when it is within 50px. 1.3s between rakes.' },
        { tag: 'utility', label: 'Permanent', detail: 'Lasts the rest of the fight. Any number can hunt the same enemy.' },
      ],
      notes: ['Keep moving. A shadow walks the path you took, so a target that stands still gets caught.'],
    },
  ],

  abilities: {
    'shd-claw': {
      basics:
        'Throw a shadowy hand up to 440px. It hits for 12 damage and adds 12% shadow. Then it '
        + 'pulls the enemy slowly toward your cursor for 0.9 seconds, about 110px. They can still '
        + 'attack while being pulled. 0.75s cooldown.',
      cast: 'Click, toward the cursor (hold to keep throwing).',
      effects: [
        { tag: 'damage', label: 'The hand', detail: '12 damage and +12% shadow.' },
        { tag: 'control', label: 'The pull', detail: 'Pulled toward your cursor at 120 px/s for 0.9s.' },
        { tag: 'utility', label: 'Availability', detail: '0.75s cooldown.' },
      ],
      notes: ['Pull them onto a trap you built.'],
      upgrade: {
        basics:
          'A claw that misses every enemy but passes over one of your own traps grabs it. Keep holding '
          + 'Click and the trap is dragged toward your cursor at 300 px/s for up to 1.8 seconds. A '
          + 'dragged trap still goes off on anyone it reaches.',
        effects: [
          { tag: 'utility', label: 'Trap Haul', detail: 'Drag your own trap toward the cursor while Click is held, up to 1.8s.', requiresUpgrade: 'click' },
        ],
      },
    },

    'shd-trap': {
      basics:
        'Stand still for 1 second to build the trap your dial has selected, at your feet. Moving '
        + 'cancels the build without using the cooldown. Enemies cannot see traps; you can. Up to 4 at '
        + 'once, each lasting 30 seconds. 3.5s cooldown.',
      cast: 'E, then stand still for 1s. Scroll the mouse wheel or click the dial (bottom right) to pick the trap.',
      effects: [
        { tag: 'damage', label: 'Snap Trap', detail: '22 damage, +15% shadow and a 1.8s stun (made longer by their bar).' },
        { tag: 'area', label: 'Plume Trap', detail: '16 damage to everyone within 85px. Leaves a 75px mist for 5s that adds 8% shadow a second.' },
        { tag: 'dot', label: 'Venom Trap', detail: 'The widest trap. 6 damage, then a poison for 6s: 3 damage and 7% shadow a second.' },
        { tag: 'utility', label: 'Hidden', detail: 'Invisible to enemies. Armed 0.4s after it is built; the oldest goes when you build a fifth.' },
      ],
      notes: ['Traps hit shadow-sick enemies twice as hard, including the venom ticks.', 'You cannot move while you build. Press E again to cancel.'],
      upgrade: {
        basics:
          'Every trap is 25% bigger, and the dial gets three more. Tripwire: a stake wired to the next '
          + 'trap you build. Shot Trap: points the way you aim and fires darts down that line. Stepping '
          + 'on it breaks it. Shrapnel Trap: a small hit that scatters caltrops.',
        effects: [
          { tag: 'area', label: 'Bigger', detail: 'Trigger radius and blasts are 25% larger.', requiresUpgrade: 'e' },
          { tag: 'control', label: 'Tripwire', detail: 'Crossing the wire tangles: 40% slower and 25% more damage taken for 2.5s.', requiresUpgrade: 'e' },
          { tag: 'dot', label: 'Shot Trap', detail: 'Anyone within 320px in front draws a dart every 1.6s: 4 damage, then +30% shadow over 3s.', requiresUpgrade: 'e' },
          { tag: 'control', label: 'Shrapnel Trap', detail: '6 damage, then 9 caltrops for 9s. Each one: 4 damage and 40% slower for 1.5s.', requiresUpgrade: 'e' },
        ],
      },
    },

    'shd-blight': {
      basics:
        'Launch a black and purple bomb up to 480px. It sticks to the first enemy it hits, or sits '
        + 'where it lands. Press R again to set it off: 16 damage in 70px and Shadow Sickness for 3 '
        + 'seconds. It goes off by itself after 5 seconds. 8s cooldown.',
      cast: 'R to throw, R again to detonate.',
      effects: [
        { tag: 'damage', label: 'Detonation', detail: '16 damage and +10% shadow to every enemy within 70px.' },
        { tag: 'debuff', label: 'Shadow Sickness', detail: '3 seconds. Their bar does not fade, shadow they gain is doubled, and your traps and mines hit them twice as hard.' },
        { tag: 'utility', label: 'Availability', detail: '8s cooldown, starting when you throw it.' },
      ],
      upgrade: {
        basics:
          'Recasting winds a ring that closes on the bomb over 1.4 seconds, and the bomb goes off when it '
          + 'lands. Press R a third time on the beat (within 0.18s of the landing) and the blast also '
          + 'stuns for 1.2s. Dark energy then throws every trap of yours within 340px onto the enemy, and '
          + 'each one goes off.',
        effects: [
          { tag: 'control', label: 'On the beat', detail: '1.2s stun on everyone the blast hits.', requiresUpgrade: 'r' },
          { tag: 'damage', label: 'Dark energy', detail: 'Every trap of yours within 340px is thrown onto the nearest victim and set off.', requiresUpgrade: 'r' },
        ],
      },
    },

    'shd-lantern': {
      basics:
        'Plant a crooked iron post with a black lantern, up to 260px away. Its purple light reaches '
        + '140px for 8 seconds and adds shadow to enemies inside. Enemies at 50% shadow or more also '
        + 'burn in purple flames, and the flames get hotter as the bar fills. Up to 2 lanterns. 6s '
        + 'cooldown.',
      cast: 'F, at the cursor.',
      effects: [
        { tag: 'debuff', label: 'Black-light', detail: '+6% shadow a second to every enemy inside 140px.' },
        { tag: 'dot', label: 'Purple flames', detail: 'At 50% shadow or more: 2 damage a second, rising to 8 a second at a full bar.' },
        { tag: 'summon', label: 'The posts', detail: '8 seconds each, 2 at once; a third replaces the oldest.' },
      ],
      upgrade: {
        basics:
          'Lunar Primer: traps inside your lantern light fill a charge ring over 6 seconds and keep the '
          + 'charge after the lantern is gone. At full charge a trap is 1.5x the size and its damage, '
          + 'shadow, caltrops and tangles are doubled.',
        effects: [
          { tag: 'utility', label: 'Charge', detail: 'Fills over 6s in your lantern light. Never drains.', requiresUpgrade: 'f' },
          { tag: 'damage', label: 'Primed', detail: 'Up to 2x effects and 1.5x size at full charge.', requiresUpgrade: 'f' },
        ],
      },
    },

    'shd-dark': {
      basics:
        'For 10 seconds the whole floor goes under purple cloud, laid out as a minesweeper board in '
        + '40px tiles. Each step an enemy takes uncovers the tile under them. Uncovered tiles show '
        + 'purple numbers: how many mines '
        + 'touch that tile. You can see every mine. A mine goes off when an enemy steps on its tile: '
        + '30 damage in 48px and +25% shadow.',
      cast: 'Q.',
      effects: [
        { tag: 'area', label: 'The board', detail: '10 seconds over the whole arena. About 1 tile in 20 is a mine (10–24 in all), none next to an enemy when it opens.' },
        { tag: 'damage', label: 'Mines', detail: '30 damage within 48px and +25% shadow. Twice the damage to a shadow-sick enemy.' },
        { tag: 'utility', label: 'Numbers', detail: 'An uncovered tile shows how many of the 8 tiles around it hold mines.' },
      ],
      notes: ['Enemies cannot set off a mine without walking onto its tile. Pull them onto one with the claw.'],
      upgrade: {
        basics:
          'Stifling Shade: every cast also summons a red, horned shadow on the nearest enemy for 20 '
          + 'seconds. It follows close behind and rakes for 22 damage and +12% shadow, and sets them '
          + 'alight in shadow flame for 3 seconds. While it hunts, every other shadow chasing the same '
          + 'enemy is 50% faster, follows closer and rakes more often.',
        effects: [
          { tag: 'summon', label: 'Red shade', detail: '20s, 340 px/s, 0.38s behind. Rakes every 1.1s.', requiresUpgrade: 'q' },
          { tag: 'dot', label: 'Shadow flame', detail: '4 damage a second for 3s, up to 8 at a full bar.', requiresUpgrade: 'q' },
          { tag: 'buff', label: 'The pack', detail: 'Other shadows on that enemy: 1.5x speed, 0.6x delay and rake cooldown.', requiresUpgrade: 'q' },
        ],
      },
    },
  },
};

export default shadow;
