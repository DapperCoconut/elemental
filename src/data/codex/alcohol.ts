import { ElementCodex } from '../AbilityCodex';

/**
 * Alcohol — a purple Greek god of wine.
 *
 * Verified against `src/elements/alcohol.ts` and `kits/AlcoholKit.ts`; every number is a constant at the
 * top of the kit. No upgrades, mastery or perks yet.
 */
const alcohol: ElementCodex = {
  identity:
    'A purple Greek god of wine in a white toga, a grape branch growing out of his head. He gets everyone '
    + 'drunk — himself most of all, because the drunker he is, the harder he is to hurt.',

  passives: [
    {
      name: 'High on Life',
      emoji: '🍷',
      basics:
        'Drunkenness (0–100) can be given to anyone. The drunker you are, the more your aim wanders, the more '
        + 'you sway and — past halfway — lurch about, and the more your screen swims: a purple haze, then bubbles '
        + 'and double vision, then the whole room tilting. The Alcohol user suffers all of it too, but takes '
        + 'less damage the drunker he is.',
      effects: [
        { tag: 'debuff', label: 'Aim', detail: 'Up to 18° off at full drunkenness (husks: 22°).' },
        { tag: 'control', label: 'Stumbling', detail: 'A sideways sway, and random lurches of ~45–60px from 50 drunkenness.' },
        { tag: 'buff', label: 'Damage reduction', detail: 'Up to 25% at full (45% while brewing, +20% in Drunken Rage), 60% at most.' },
        { tag: 'utility', label: 'Wears off', detail: '4 a second.' },
      ],
    },
  ],

  abilities: {
    'alcohol-flask': {
      basics:
        'Lob a flask at the cursor. It lands after a moment and bursts, leaving a puddle of alcohol. Standing in '
        + 'a puddle makes anyone drunker — the thrower too. Your own splash makes you drunk but never hurts you. '
        + 'In Drunken Rage the click whips the flask forward instead.',
      cast: 'Click. 0.65s between throws, 460px.',
      effects: [
        { tag: 'damage', label: 'Burst', detail: '11 in a 58px radius.' },
        { tag: 'debuff', label: 'Drunk', detail: '+14 to foes, +10 to yourself if you are caught in it.' },
        { tag: 'area', label: 'Puddle', detail: '34px, 6.5s, +10 drunkenness a second to anyone in it.' },
        { tag: 'damage', label: 'Flask whip (Rage)', detail: '13 and +6 drunk along a 150px lash, every 0.38s.' },
      ],
    },
    'alcohol-molotov': {
      basics:
        'Throw a bottle of flaming alcohol. It splashes drunkenness over a large area and leaves burning puddles. '
        + 'Fire spreads to every alcohol puddle it touches — flask puddles included — and burns your foes standing in it.',
      cast: 'E. 2 charges, one back every 6.5s. 520px.',
      effects: [
        { tag: 'damage', label: 'Splash', detail: '8 in a 105px radius.' },
        { tag: 'debuff', label: 'Drunk', detail: '+22 to foes.' },
        { tag: 'dot', label: 'Fire', detail: '12 a second to foes in a burning puddle; burning puddles last ~4–5s.' },
      ],
    },
    'alcohol-brewery': {
      basics: 'Toggle brewed mode: you get drunker by the second, and your drunk damage reduction is much stronger.',
      cast: 'R to toggle.',
      effects: [
        { tag: 'resource', label: 'Brewing', detail: '+9 drunkenness a second.' },
        { tag: 'buff', label: 'Damage reduction', detail: 'Up to 45% at full drunkenness instead of 25%.' },
      ],
    },
    'alcohol-rage': {
      basics:
        'Fly into a drunken rage: faster, tougher, and your click becomes a flask whip. Drunkenness drains fast '
        + 'and the rage ends when it runs dry — keep brewing to make it last.',
      cast: 'F. Needs 15 drunkenness. 14s cooldown.',
      effects: [
        { tag: 'buff', label: 'Speed', detail: '×1.4.' },
        { tag: 'buff', label: 'Resistance', detail: '+20% damage reduction.' },
        { tag: 'cost', label: 'Drain', detail: '15 drunkenness a second (brewing gives 9 back).' },
      ],
    },
    'alcohol-toast': {
      basics:
        'You and the nearest enemy drink from a poisoned wine glass. Both drop to 100 health and cannot rise above it. '
        + 'When the 12-second clock runs out you both die — and the enemy takes the win. Win first. In Invasion the '
        + 'husk that drank dies when the clock runs out, and you are left on 1 health.',
      cast: 'Q. Charged ultimate.',
      effects: [
        { tag: 'debuff', label: 'Poison', detail: 'Both drinkers held at 100 health or less.' },
        { tag: 'cost', label: 'Clock', detail: '12s, then death.' },
      ],
    },
  },
};

export default alcohol;
