import { ElementCodex } from '../AbilityCodex';

/**
 * Fear — a toothless black shadow and five phobias (element id `silence`; remade 2026-12-14).
 *
 * Verified against `src/elements/silence.ts` and `kits/FearKit.ts`. Every number below is a
 * constant at the top of the kit. No upgrades, perks or mastery: every key is `noUpgrade`.
 */
const silence: ElementCodex = {
  identity:
    'A black shadow with no eyes and a mouth with no teeth in it, dripping goo wherever it goes. '
    + 'It frightens with needles, cages, the dark and the enemy\'s own ghost, then hits the '
    + 'frightened harder — and pulls teeth for its smile.',

  passives: [
    {
      emoji: '💓',
      name: 'Extreme Fear',
      basics:
        'Every enemy has a fear meter, 0 to 100, shown on their own screen as a heart that beats '
        + 'faster the more afraid they are. Your blows land harder on a frightened enemy, and each '
        + 'one spends some of the fear.',
      effects: [
        { tag: 'debuff', label: 'Frightened', detail: 'Your strikes deal up to 60% more damage, scaled by fear (30% at 50 fear).' },
        { tag: 'utility', label: 'Spent', detail: 'Each strike removes 30% of their fear plus 4.' },
        { tag: 'utility', label: 'Sources', detail: 'A needle stuck in them 5 a second, the cage 14 a second, the dark 10 a second, their ghost 12 a touch, Agoraphobia 8 a second.' },
        { tag: 'utility', label: 'Ebb', detail: 'Fear starts draining 2.5s after it was last fed, 4 a second.' },
        { tag: 'debuff', label: 'Heartbeat', detail: '62 beats a minute at rest, +1.3 per point of fear. From 55 fear the edges of their screen darken.' },
      ],
      notes: ['Strikes are the needle, its rip, the pincer and the jumpscare. The ghost and the heart are dread: they never spend fear.'],
    },
    {
      emoji: '🦷',
      name: 'Teeth',
      basics:
        'Every needle you rip out knocks a tooth out of them. Walk over your teeth to put them in '
        + 'your smile — it fills in tooth by tooth.',
      effects: [
        { tag: 'buff', label: 'Smile', detail: '+4% damage on everything you deal per tooth, up to 10 teeth (+40%). They stay for the bout.' },
        { tag: 'utility', label: 'On the floor', detail: 'Up to 12 lie around at once; the oldest goes first. Only you can pick up yours.' },
      ],
    },
  ],

  abilities: {
    'fear-needle': {
      basics:
        'Throw a needle on a thin string. It sticks in whoever it hits, and 2s later the string rips '
        + 'it out — a spray of blood, more damage, and a tooth left on the floor. In your own dark '
        + 'the click is a jumpscare; with the pincer out, it is a stab.',
      cast: 'Click toward the cursor. 0.65s cooldown.',
      effects: [
        { tag: 'damage', label: 'Needle', detail: '6 damage when it sticks. Flies 640px/s, up to 430px.' },
        { tag: 'damage', label: 'Rip', detail: '10 more damage 2s later, and a tooth drops between them and you.' },
        { tag: 'debuff', label: 'Fear', detail: '+5 fear a second while it is in them.' },
      ],
      noUpgrade: true,
    },

    'fear-cage': {
      basics:
        'Drop a square rusty cage on the cursor. It starts big and shrinks for 5s. Nobody who was inside '
        + 'can leave, nobody outside can get in — you included — but every shot passes the bars.',
      cast: 'E, at the cursor (up to 420px away). 11s cooldown.',
      effects: [
        { tag: 'control', label: 'Cage', detail: 'A 260px square, shrinking to 88px over 5s.' },
        { tag: 'debuff', label: 'Fear', detail: '+14 fear a second to enemies inside.' },
      ],
      noUpgrade: true,
    },

    'fear-dark': {
      basics:
        'Throw a smoke grenade with red eyes painted on it. It bursts into a dark cloud that keeps '
        + 'growing, red eyes opening in it. Enemies inside see only a tiny circle round themselves. '
        + 'Inside it you are a featureless cloud, and your click jumpscares.',
      cast: 'R, at the cursor (up to 440px away). 16s cooldown. Lands after 0.5s.',
      effects: [
        { tag: 'area', label: 'Dark', detail: '36px radius, growing to 175px over 3.2s; lasts 8.5s.' },
        { tag: 'debuff', label: 'Blind', detail: 'An enemy inside sees only 52px around them. A bot inside loses you.' },
        { tag: 'debuff', label: 'Fear', detail: '+10 fear a second to enemies inside.' },
        { tag: 'damage', label: 'Jumpscare', detail: 'Click in your dark: 6 + 0.45 per point of fear to every enemy within 160px, then the fear bonus on top. 1.4s between scares.' },
        { tag: 'control', label: 'Flee', detail: 'Scared enemies run straight away from you for 1.1s, out of control.' },
      ],
      noUpgrade: true,
    },

    'fear-pincer': {
      basics:
        'Grow a huge pincer out of your back. While it is out the click stabs with it toward the '
        + 'cursor. Whoever it stabs bleeds, and a black ghost of them rises and follows their every '
        + 'step a moment behind. When it catches up to them, it hurts.',
      cast: 'F. 15s cooldown. The pincer stays 7s.',
      effects: [
        { tag: 'damage', label: 'Stab', detail: '14 damage to every enemy on a 165px line.' },
        { tag: 'summon', label: 'Ghost', detail: 'Follows their path 0.9s behind for 6s (a new stab renews it).' },
        { tag: 'dot', label: 'Caught', detail: 'Each time the ghost touches them: 6 damage and +12 fear, at most every 0.6s. Standing still lets it catch up.' },
      ],
      noUpgrade: true,
    },

    'fear-agora': {
      basics:
        'Shadowy figures crowd every edge of the screen, every eye on the enemy. Their heart appears '
        + 'on their cursor and keeps wandering off; they must keep it inside a ring in the middle of '
        + 'their screen. The more you hurt them, the harder it shakes.',
      cast: 'Q. Ultimate (charged by damage dealt and taken). Lasts 8s.',
      effects: [
        { tag: 'damage', label: 'Heart out', detail: 'After 0.45s outside the 72px ring: 7 damage every 0.5s until it is back in.' },
        { tag: 'debuff', label: 'Shaking', detail: 'Damage taken while it runs makes the heart wander faster.' },
        { tag: 'debuff', label: 'Fear', detail: '+8 fear a second for the 8s.' },
      ],
      notes: ['Bots and husks play it too, worse the easier they are.'],
      noUpgrade: true,
    },
  },
};

export default silence;
