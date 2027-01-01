import type { FocusSet } from '../Focuses';

/** Focuses for `joviality`, `leather`, `romance`, `stone`, `friction`. Rules and how-to: docs/claude/focuses.md. */
export const jovialityToFriction: FocusSet = {
  homeHue: { joviality: 130, leather: 28, romance: 338, stone: 38, friction: 32 },
  greyLift: { leather: 0.25, stone: 0.4, friction: 0.35 },
  focuses: [
    // ── Joviality ───────────────────────────────────────────────────
    {
      id: 'joviality-naughty', elementId: 'joviality', name: 'Naughty List', emoji: '📜', tint: 0xf04848,
      description: 'He has checked it twice. You are on it twice.',
      showcase: 'jov-ornament',
      gains: [
        'Ornaments come in a fixed order, red, red, green, instead of at random',
        'A red one deals 9 instead of 7',
      ],
      costs: [
        'Your Wishlist holds one wish instead of three',
        'Pacify lasts 1 second instead of 1.5',
      ],
      stats: {},
    },
    {
      id: 'joviality-santa', elementId: 'joviality', name: 'Dear Santa', emoji: '✉️', tint: 0x4090f0,
      description: 'I have been very good this year. Please hurry.',
      showcase: 'jov-wishlist',
      gains: [
        'Wishes come true in 16 seconds instead of 24',
        'Each one that does brings the others 5 seconds closer',
      ],
      costs: [
        'Damage you take pushes wishes back twice as far',
        'Gift! draws the enemy for 2 seconds instead of 4',
      ],
      stats: {},
    },
    {
      id: 'joviality-prankster', elementId: 'joviality', name: 'Prankster', emoji: '🎁', tint: 0xb860f0,
      description: 'It is the thought that counts. The thought was gunpowder.',
      showcase: 'jov-gift',
      gains: [
        'Every gift goes off in the face of the enemy who opens it, for 18 damage',
        'Pacify, which throws gifts of its own, lasts 2.2 seconds instead of 1.5',
      ],
      costs: [
        'A red ornament deals 5 instead of 7',
        'Wishlist takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'jov-wishlist': 1.5 } },
    },

    // ── Leather ─────────────────────────────────────────────────────
    {
      id: 'leather-bullwhip', elementId: 'leather', name: 'Bullwhip', emoji: '🐂', tint: 0xe84060,
      description: 'Only the last inch matters. Keep them on it.',
      showcase: 'leather-whip',
      gains: [
        'The Leather Whip reaches 230 instead of 175',
        'A crack deals 26 instead of 18',
        'With Knotting, the whip carries seven knots instead of five',
      ],
      costs: [
        'A lash that is not a crack deals 4 instead of 8',
        'Barrel Whip fires four rounds instead of six',
      ],
      stats: {},
    },
    {
      id: 'leather-gunslinger', elementId: 'leather', name: 'Gunslinger', emoji: '🔫', tint: 0x4888f0,
      description: 'Six was never going to be enough.',
      showcase: 'leather-barrel',
      gains: [
        'The quick reload comes up every time, brand or no brand, for the Iron Horse rifle too',
        'With Hot Loads, the flaming stretch is half again as wide',
        'Reloads landed in a row add 2 damage a round, up to 4. Missing one loses it',
        'Barrel Whip fires eight rounds instead of six',
      ],
      costs: [
        'A whip crack deals 10 instead of 18',
        'Lasso takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'leather-lasso': 1.5 } },
    },
    {
      id: 'leather-wrangler', elementId: 'leather', name: 'Wrangler', emoji: '🪢', tint: 0x48c068,
      description: 'Rope them, drag them in, sign your work.',
      showcase: 'leather-lasso',
      gains: [
        'Hauling an enemy in with the Lasso brands them',
        'The rope takes twice as much pulling to work loose',
        'The Lasso flies 35% further',
        'With Lasso Slam, the slam deals 25 instead of 18 and leaves nine scraps instead of six',
      ],
      costs: [
        'A whip crack deals 11 instead of 18',
        'Brand takes 60% longer to come back',
      ],
      stats: { cooldowns: { 'leather-brand': 1.6 } },
    },

    // ── Passion (id `romance`) ──────────────────────────────────────
    {
      id: 'romance-cupid', elementId: 'romance', name: 'Cupid', emoji: '🏹', tint: 0xf0b030,
      description: 'Aim for the heart. Not near it.',
      showcase: 'romance-bite',
      gains: [
        'A perfect Love Bite deals 22 instead of 16',
        'Every third dead-centre hit in a row deals 20 more',
      ],
      costs: [
        'A graze deals 2 instead of 5',
        'Make-out takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'romance-makeout': 1.5 } },
    },
    {
      id: 'romance-chocolatier', elementId: 'romance', name: 'Chocolatier', emoji: '🍫', tint: 0x9860f0,
      description: 'Nobody walks away from the whole box.',
      showcase: 'romance-chocolates',
      gains: [
        'Box of Chocolates lobs eleven instead of seven, and five can stick at once instead of three',
        'Puddles last 6 seconds instead of 2.6',
        'While an enemy stands in one, the sticky damage does not wear off',
      ],
      costs: [
        'Love Bite deals 3 to 10 instead of 5 to 16',
        'Smooch takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'romance-smooch': 1.4 } },
    },
    {
      id: 'romance-heartbreaker', elementId: 'romance', name: 'Heartbreaker', emoji: '💔', tint: 0x38a8f0,
      description: 'It is not you. It is what I am about to do to you.',
      showcase: 'romance-makeout',
      gains: [
        'Make-out works on anyone under 75% health instead of 50%',
        'They swoon and drop under 25% instead of 15%',
      ],
      costs: [
        'Box of Chocolates lobs four instead of seven',
        'Shoot Your Shot! costs 30% more to charge',
      ],
      stats: { cooldowns: { 'romance-shot': 1.3 } },
    },

    // ── Stone ───────────────────────────────────────────────────────
    {
      id: 'stone-skipping', elementId: 'stone', name: 'Skipping Stones', emoji: '🪨', tint: 0x30c8b8,
      description: 'All in the wrist. The rock weighs forty pounds.',
      showcase: 'stone-lob',
      gains: [
        'A lobbed rock skips off the floor and platforms twice before it breaks',
        'Each skip adds 5 damage',
      ],
      costs: [
        'Statue deals 30% less',
        'Earth-rend takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'stone-rend': 1.4 } },
    },
    {
      id: 'stone-monolith', elementId: 'stone', name: 'Monolith', emoji: '🗿', tint: 0xf0a028,
      description: 'Gravity had the first word. You get the last.',
      showcase: 'stone-statue',
      gains: [
        'A second quake follows every Statue, 30% wider and 60% as hard',
        'Statue comes back 25% sooner',
      ],
      costs: [
        'You keep one Rock Formation at a time instead of three',
        'Catacombs costs 30% more to charge',
      ],
      stats: { cooldowns: { 'stone-statue': 0.75, 'stone-catacombs': 1.3 } },
    },
    {
      id: 'stone-landslide', elementId: 'stone', name: 'Landslide', emoji: '⛰️', tint: 0xf05048,
      description: 'Built to last six seconds.',
      showcase: 'stone-form',
      gains: [
        'A Rock Formation that breaks or runs out falls whole, crushing for 28 to 48',
        'Rock Formation comes back 40% sooner',
      ],
      costs: [
        'They stand for 6 seconds instead of 20',
        'Lob deals 35% less',
      ],
      stats: { cooldowns: { 'stone-form': 0.6 } },
    },

    // ── Friction ────────────────────────────────────────────────────
    {
      id: 'friction-hotlap', elementId: 'friction', name: 'Hot Lap', emoji: '🏁', tint: 0xf04030,
      description: 'Round again. And again. And again.',
      showcase: 'fric-eight',
      gains: [
        'Closing a loop sets off all ground still burning, for 16 damage. A patch can go off twice more',
        'Ground burns for 8 seconds instead of 4.5',
      ],
      costs: [
        'Spark Dance\'s sparks deal half damage',
        'Wall Grind takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'fric-grind': 1.5 } },
    },
    {
      id: 'friction-topspeed', elementId: 'friction', name: 'Top Speed', emoji: '💨', tint: 0x30b8f0,
      description: 'Brakes are for people with somewhere to stop.',
      showcase: 'fric-slide',
      gains: [
        'Full momentum makes you 80% faster instead of 45%',
        'Spark Slide hits harder with momentum, for up to 18 instead of 6',
      ],
      costs: [
        'Being hit costs you half your momentum bar instead of 30%',
        'Closing a loop deals 20 instead of 32',
      ],
      stats: {},
    },
    {
      id: 'friction-showstopper', elementId: 'friction', name: 'Showstopper', emoji: '🎆', tint: 0xd858e8,
      description: 'Always leave them wanting less.',
      showcase: 'fric-dance',
      gains: [
        'Spark Dance holds three charges instead of two',
        'A third dance straight after the flip throws a giant barrage, fault line or not',
      ],
      costs: [
        'Spark Slide takes 40% longer to come back',
        'Final Fault costs 40% more to charge',
      ],
      stats: { cooldowns: { 'fric-slide': 1.4, 'fric-fault': 1.4 } },
    },
  ],
};
