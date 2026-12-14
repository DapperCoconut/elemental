import { ElementCodex } from '../AbilityCodex';

/**
 * Signal — a gameshow host who lives in a TV, with a studio TV over the arena whose channels are
 * minigames both fighters play.
 *
 * Numbers come from the constants at the top of `kits/SignalKit.ts`, `kits/SignalGames.ts` and
 * `kits/SignalOver.ts`, and the tables in `kits/SignalDefs.ts`. No upgrades, mastery or perks yet.
 */
const signal: ElementCodex = {
  identity:
    'A gameshow host who is a television: purple plastic, rabbit ears, a pixel face on the screen and a microphone '
    + 'in hand. A studio TV hangs over every fight it is in, and whatever is on, both fighters have to play.',

  passives: [
    {
      emoji: '📺',
      name: 'Endless Film',
      basics:
        'A big TV fills a strip above the arena; the view zooms out to make room, and the arena itself is unchanged. '
        + 'Its channels are minigames that both fighters play at once. Click on the TV to play (those clicks never '
        + 'fire your abilities); the arrow keys move your 8-bit fighter on the Game channel. The TV shows static '
        + 'until the first channel change.',
      effects: [
        { tag: 'utility', label: 'Both play', detail: 'Whoever you are fighting plays the same channel against you, and its wins hurt you too.' },
      ],
    },
  ],

  abilities: {
    'sig-broadcast': {
      basics:
        'Your face leaves your screen and appears on a new TV at the cursor. A moment later it flies back to you, '
        + 'hitting everything on its way. The TV switches off after 2s.',
      cast: 'Click (hold to keep casting). 0.9s.',
      effects: [
        { tag: 'damage', label: 'Face', detail: '14 to each enemy the returning face touches, once each. TV up to 460px away; the face leaves after 0.26s at 950 px/s.' },
      ],
    },
    'sig-appraise': {
      basics:
        'Hold out a valuable that keeps changing. Press E again to throw whatever you are holding; its price shows '
        + 'above you when it flies. Nothing tells you the value before you throw: learn the prices.',
      cast: 'E to hold, E to throw (it throws itself after 6s). 5s cooldown after a throw.',
      effects: [
        { tag: 'damage', label: 'Prices', detail: 'Rubber Duck $5: 8 · Watch $500: 16 · Ring $5,000: 24 · Trophy $50,000: 34 · Crown $250,000: 46 · Diamond $1,000,000: 60.' },
        { tag: 'utility', label: 'Cycle', detail: 'A new random valuable every 0.18s. Thrown at 560 px/s.' },
      ],
    },
    'sig-channel': {
      basics:
        'Point the remote at the TV and go to the next channel. A channel plays until it is changed again.',
      cast: 'R. 2.5s cooldown.',
      effects: [
        { tag: 'utility', label: '1 Game Show', detail: 'A trivia question about the game, 4 answers, 8s. Right heals you 10; wrong or no answer hurts you 8.' },
        { tag: 'damage', label: '2 Cooking', detail: 'Chop (6 clicks), take it off the heat in the green zone, serve. Perfect 16, raw 7, burnt 4 to the enemy.' },
        { tag: 'damage', label: '3 Game', detail: 'A random 8-bit fire, water or life fighter each. Arrows move it, every click fires forward. Hits deal 3–5.' },
        { tag: 'damage', label: '4 History', detail: 'Pick a lane to stand in and a lane to shoot. Every 8s both cowboys fire: a hit deals 16.' },
        { tag: 'damage', label: '5 Nature', detail: '3 penguins each on an iceberg: drag to aim, all launch every 8s. Each one that falls off hurts its owner 12.' },
      ],
    },
    'sig-rig': {
      basics:
        'Rig the show on the channel that is on.',
      cast: 'F. 12s cooldown (not spent if the Rig cannot take).',
      effects: [
        { tag: 'utility', label: 'Game Show', detail: 'Two wrong answers vanish, for you only.' },
        { tag: 'heal', label: 'Cooking', detail: 'Golden Platter: your next dish also heals you 60% of its damage.' },
        { tag: 'damage', label: 'Game', detail: 'Your 8-bit special: fire bombs, a water stream, or brambles along the floor.' },
        { tag: 'damage', label: 'History', detail: 'Your next shot hits all 3 lanes (16 each).' },
        { tag: 'control', label: 'Nature', detail: 'Your hardest-launched penguin enrages: it ploughs through enemy penguins, batting them away.' },
      ],
    },
    'sig-over': {
      basics:
        'The arena freezes and every channel floods the whole screen: five quick head-to-head rounds in a row. '
        + 'Each round, the one who scored less takes a big hit.',
      cast: 'Q (ultimate, charged by damage). 30s.',
      effects: [
        { tag: 'damage', label: 'Rounds', detail: 'Game Show, Cooking, Game, History, Nature — ~6s each. The loser takes 18; a tie hurts no one.' },
        { tag: 'control', label: 'Freeze', detail: 'Neither fighter can move or cast while it runs.' },
      ],
    },
  },
};

export default signal;
