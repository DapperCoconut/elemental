import { ElementCodex } from '../AbilityCodex';

/**
 * Gas — a body of glass and steel full of gas.
 *
 * Verified against `src/elements/gas.ts` and `kits/GasKit.ts`; every number is a constant at the top
 * of the kit. One upgrade (Q); no mastery yet.
 */
const gas: ElementCodex = {
  identity:
    'A body of glass and steel holding huge amounts of gas in its glass dome. Fill the arena with clouds '
    + 'that fog your enemy\'s screen, swell them into big ones — then flick a single match and watch the '
    + 'whole lot go up in a chain.',

  passives: [
    {
      name: 'Gas Bar',
      emoji: '🫙',
      basics:
        'A glass bar under the top health bar holds your gas. Gas Ghouls and Full of Gas spend it and Rapid '
        + 'Release lets all of it out. It refills on its own — three times as fast for a while after you take '
        + 'a beating.',
      effects: [
        { tag: 'resource', label: 'Gas', detail: '100 max, +6 a second.' },
        { tag: 'buff', label: 'Surge', detail: '25 damage taken inside 2.5s: refills ×3 for 3.5s.' },
      ],
    },
    {
      name: 'Gassed',
      emoji: '🌫️',
      basics:
        'An enemy who stands in your gas for more than a second gets a fuzzy screen and their shots go '
        + 'slightly off. A cloud laid inside one of yours makes that cloud bigger instead of stacking.',
      effects: [
        { tag: 'debuff', label: 'Fuzzy screen', detail: '1.2s in gas: 2.5s of fog, renewed while they stay.' },
        { tag: 'debuff', label: 'Aim', detail: 'Every cast 3–7° off.' },
      ],
    },
  ],

  abilities: {
    'gas-match': {
      basics:
        'Flick a lit match up into the air. When it comes back down it sets every gas cloud it touches on fire. '
        + 'Each explosion lights the clouds its blast reaches, and so on down the chain. Bigger clouds and '
        + 'longer chains do MUCH more damage than small ones.',
      cast: 'Click (hold to keep flicking). 1s cooldown, 420px.',
      effects: [
        { tag: 'damage', label: 'Explosion', detail: '4 + 20×(size/60)^1.8 — a small puff ~5, a full cloud ~70.' },
        { tag: 'damage', label: 'Chain', detail: '+15% per link deep (up to +150%), at most 110 to one enemy per chain.' },
      ],
    },
    'gas-ghouls': {
      basics:
        'Send a burst of 3 gas ghouls swooping to your cursor. They deal no damage, but leave a trail of gas '
        + 'puffs and burst into a cloud. Anyone they touch is knocked back and gets a fuzzy screen at once.',
      cast: 'E. 25 gas. 5s cooldown.',
      effects: [
        { tag: 'control', label: 'Knockback', detail: 'Light, 70px.' },
        { tag: 'debuff', label: 'Gassed', detail: '2.5s on touch.' },
        { tag: 'utility', label: 'Clouds', detail: 'A puff every 55px, a cloud where each one ends.' },
      ],
    },
    'gas-push': {
      basics:
        'Toggle gas push mode. You run faster and leave small gas clouds behind you, while it drains your gas. '
        + 'It turns off by itself when the gas runs out.',
      cast: 'R to toggle. Needs 5 gas to start.',
      effects: [
        { tag: 'buff', label: 'Speed', detail: '+33%.' },
        { tag: 'cost', label: 'Drain', detail: '8 gas a second.' },
        { tag: 'utility', label: 'Trail', detail: 'A small cloud every 0.3s while moving.' },
      ],
    },
    'gas-release': {
      basics:
        'The glass top of your body swings open and every bit of gas you hold comes out at once — a huge '
        + 'barrage of small, spaced-out gas clouds all over the arena, a third of them round the enemy. The '
        + 'fuller you were, the more clouds. They never touch each other, so a match only lights one — fill '
        + 'the gaps with Gas Ghouls and Full of Gas to join them into one huge chain.',
      cast: 'Q. Charged ultimate. Empties the gas bar.',
      effects: [
        { tag: 'utility', label: 'Barrage', detail: '10 small clouds, +1 per 4 gas (35 at full), each 80px from the next.' },
        { tag: 'area', label: 'Spaced out', detail: 'They never touch: one match lights one. Link them with Ghouls or Full of Gas.' },
      ],
      upgrade: {
        basics:
          'Doomsday: the release also cracks the floor open in front of you, toward your cursor. Throw a match into the fissure for a '
          + 'massive explosion that lights every cloud it reaches and breaks the arena into a small round island of seven slabs. Nobody '
          + 'can walk over the cracks; dodges, dashes and knockbacks carry you across. Gas lands closer together on the smaller floor.',
        effects: [
          { tag: 'utility', label: 'Fissure', detail: '150px long, open for 12s.' },
          { tag: 'damage', label: 'Explosion', detail: '80 near the middle, down to 40 at 230px. Counts toward the 110 cap of the chain it starts.' },
          { tag: 'area', label: 'Broken arena', detail: 'Lasts the rest of the match, once per match. In boss fights, invasions and mapped arenas only the explosion happens.' },
        ],
      },
    },
  },
};

export default gas;
