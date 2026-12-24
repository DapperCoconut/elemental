import type { FocusSet } from '../Focuses';

/** Focuses for `code`, `signal`, `mercury`, `economy`, `sugar`. Rules and how-to: docs/claude/focuses.md. */
export const codeToPain: FocusSet = {
  homeHue: { code: 138, signal: 262, mercury: 207, economy: 146, sugar: 357 },
  greyLift: { mercury: 0.45, signal: 0.25 },
  focuses: [
    // ── Code ────────────────────────────────────────────────────────
    {
      id: 'code-daemon', elementId: 'code', name: 'Daemon', emoji: '⚙️', tint: 0x4a8cff,
      description: 'Write it once. Let it fight for you.',
      showcase: 'cde-if',
      gains: [
        'Five If statements run at once instead of three',
        'Each can fire again after 1.5 seconds instead of 2',
      ],
      costs: [
        'Your own Code Blasts take 35% longer to reload',
        'Statements heal 4 and shield 10, instead of 8 and 20',
      ],
      stats: {},
    },
    {
      id: 'code-mainframe', elementId: 'code', name: 'Mainframe', emoji: '🖥️', tint: 0xf0a828,
      description: 'Park the screen on them and shoot straight through it.',
      showcase: 'cde-blast',
      gains: [
        'A Code Blast that flies through your terminal hits 50% harder',
        'You drag the terminal more than twice as fast',
        'It burns for 9 a tick instead of 5, and that goes for you too',
      ],
      costs: [
        'Only one If statement at a time instead of three',
        'Force Quit comes back in 13 seconds instead of 9',
      ],
      stats: {},
    },
    {
      id: 'code-segfault', elementId: 'code', name: 'Segfault', emoji: '💣', tint: 0xf048a8,
      description: 'Every program you open is a bomb with a window.',
      showcase: 'cde-codex',
      gains: [
        'The Codex explodes when it crashes, hurting anyone by the terminal for 60',
        'Force Quit blows up apps for 60 instead of 40, and reaches 50 pixels further',
        'The Codex comes back in 8 seconds instead of 12',
      ],
      costs: [
        'Code Blasts deal 25% less',
        'Mod Editor costs 30% more to charge',
      ],
      stats: { cooldowns: { 'cde-mod': 1.3 } },
    },

    // ── Signal ────────────────────────────────────────────────────────
    {
      id: 'signal-reruns', elementId: 'signal', name: 'Reruns', emoji: '📺', tint: 0x30b8e8,
      description: 'You have seen this one. It still hurts.',
      showcase: 'sig-broadcast',
      gains: [
        'Broadcast TVs stay on for 6 seconds instead of 2, up to three at once',
        'Each new Broadcast sends your face home from every standing TV too, for 7 a hit',
      ],
      costs: [
        'Appraisal comes back in 8 seconds instead of 5',
        'Rig comes back in 16 seconds instead of 12',
      ],
      stats: {},
    },
    {
      id: 'signal-appraiser', elementId: 'signal', name: 'Appraiser', emoji: '💎', tint: 0xf0b428,
      description: 'Wait for the diamond. Throw the diamond.',
      showcase: 'sig-appraise',
      gains: [
        'Valuables change every 0.26 seconds instead of 0.18',
        'Landing a Trophy, Crown or Diamond brings Appraisal back in 1.5 seconds',
        'They fly 30% faster',
      ],
      costs: [
        'Broadcast deals 8 instead of 14',
        'Overstimulate costs 30% more to charge',
      ],
      stats: { cooldowns: { 'sig-over': 1.3 } },
    },
    {
      id: 'signal-primetime', elementId: 'signal', name: 'Prime Time', emoji: '🎬', tint: 0x8a5cf5,
      description: 'The real fight is on the television.',
      showcase: 'sig-rig',
      gains: [
        'Anything on the TV that hurts them hurts 50% more, Overstimulate included',
        'What heals you on the TV heals 50% more',
        'Rig comes back in 7 seconds instead of 12',
      ],
      costs: [
        'Broadcast deals 9 instead of 14',
        'Appraisal comes back in 8 seconds instead of 5',
      ],
      stats: {},
    },

    // ── Mercury ────────────────────────────────────────────────────────
    {
      id: 'mercury-contamination', elementId: 'mercury', name: 'Contamination', emoji: '☣️', tint: 0x68c838,
      description: 'Ruin the floor first. The rest is easy.',
      showcase: 'mercury-shot',
      gains: [
        'Every Momentum Shot leaves a puddle where it stops, hit or miss',
        'Poison makes them take up to 45% more damage instead of 30%',
        'It lasts 6 seconds instead of 4',
      ],
      costs: [
        'Momentum Shot deals 30% less',
        'Splatter comes back in 9.5 seconds instead of 6.5',
      ],
      stats: {},
    },
    {
      id: 'mercury-quicksilver', elementId: 'mercury', name: 'Quicksilver', emoji: '🛷', tint: 0x9060f5,
      description: 'Do not slide past them. Slide through them.',
      showcase: 'mercury-slide',
      gains: [
        'Slick-Slide cuts anyone you run through for 14 to 24, harder the faster you go',
        'It leaves puddles behind, though one slide never lasts past 3 seconds',
        'It comes back in 4 seconds instead of 6',
      ],
      costs: [
        'Splatter deals 30% less',
        'Bead comes back in 13 seconds instead of 9',
      ],
      stats: {},
    },
    {
      id: 'mercury-liquefaction', elementId: 'mercury', name: 'Liquefaction', emoji: '🫠', tint: 0xf07838,
      description: 'Dying is the opening move.',
      showcase: 'mercury-metallurgy',
      gains: [
        'Melting on death bursts for 20 around you, and throws out five puddles',
        'You stay a slime for 11 seconds instead of 8',
        'Slime Dash deals 50% more',
      ],
      costs: [
        'A slime reforms with 70 health instead of 100',
        'Momentum Shot deals 30% less',
      ],
      stats: {},
    },

    // ── Economy ────────────────────────────────────────────────────────
    {
      id: 'economy-change', elementId: 'economy', name: 'Loose Change', emoji: '🪙', tint: 0xf0b428,
      description: 'Throw it all. Pick up what you drop.',
      showcase: 'eco-coins',
      gains: [
        'Coin Toss throws five coins instead of three',
        'A coin that misses stays on the floor for 9 seconds: walk over it for $6k',
      ],
      costs: [
        'Financial Ruin lends $120k instead of $200k, at the same interest',
        'Gold bars deal 5 instead of 8',
      ],
      stats: {},
    },
    {
      id: 'economy-trader', elementId: 'economy', name: 'Day Trader', emoji: '📈', tint: 0x4090f8,
      description: 'Buy low. Sell high. Aim for the head.',
      showcase: 'eco-trickle',
      gains: [
        'A share sold for 10% over what you paid throws a free coin at them for 10, up to 4 a second',
        'You can hold 20 shares of each stock instead of 10',
      ],
      costs: [
        'Coin Toss pays back 1.4 times the cost instead of 1.7',
        'Insurance lasts 8 seconds instead of 12',
      ],
      stats: {},
    },
    {
      id: 'economy-leverage', elementId: 'economy', name: 'Leverage', emoji: '🏦', tint: 0xf04848,
      description: 'Win before the bank calls.',
      showcase: 'eco-ruin',
      gains: [
        'Financial Ruin lends $350k instead of $200k',
        'While you owe it, everything you do deals 40% more',
        'A mortgaged ability pays $45k a use instead of $30k',
      ],
      costs: [
        'The interest is $125k instead of $50k',
        'Insurance costs $100k instead of $50k',
      ],
      stats: {},
    },

    // ── Pain (id `sugar`) ────────────────────────────────────────────────────────
    {
      id: 'sugar-onslaught', elementId: 'sugar', name: 'Onslaught', emoji: '🥊', tint: 0xf0a020,
      description: 'Save it up. Then let all of it go.',
      showcase: 'pain-barrage',
      gains: [
        'Barrage burns all of your pain instead of half: 23 punches from a full bar, not 13',
        'Each Barrage punch that lands gives 2 pain back',
        'Barrage comes back 30% sooner',
      ],
      costs: [
        'Bout deals 30% less',
        'Shoulder Check takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'pain-barrage': 0.7, 'pain-shoulder': 1.5 } },
    },
    {
      id: 'sugar-grudge', elementId: 'sugar', name: 'Grudge', emoji: '🩸', tint: 0xa058f0,
      description: 'Hurt yourself. Make it their problem.',
      showcase: 'pain-torture',
      gains: [
        'Health you lose to Torture is added to your next Bout\'s damage, up to 40',
        'Torture comes back twice as fast',
      ],
      costs: [
        'Shoulder Check and Leap Slam deal 30% less',
        'Final Stand costs 40% more to charge',
      ],
      stats: { cooldowns: { 'pain-torture': 0.5, 'pain-stand': 1.4 } },
    },
    {
      id: 'sugar-piledriver', elementId: 'sugar', name: 'Pile Driver', emoji: '⬇️', tint: 0x3890f8,
      description: 'They get up. You land on them again.',
      showcase: 'pain-shoulder',
      gains: [
        'After a Shoulder Check you can Leap Slam three times in a row instead of once',
        'Each Leap Slam costs 15 pain instead of 25',
      ],
      costs: [
        'A full bar\'s Barrage throws 8 punches instead of 13',
        'Torture gives 30% less pain',
      ],
      stats: {},
    },
  ],
};
