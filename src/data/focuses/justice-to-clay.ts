import type { FocusSet } from '../Focuses';

/** Focuses for `justice`, `dream`, `chalk`, `magma`, `clay`. Rules and how-to: docs/claude/focuses.md. */
export const justiceToClay: FocusSet = {
  homeHue: { justice: 43, dream: 250, chalk: 340, magma: 18, clay: 23 },
  greyLift: { justice: 0.3, dream: 0.25, chalk: 0.35, clay: 0.25 },
  focuses: [
    // ── Justice ────────────────────────────────────────────────────────
    {
      id: 'justice-gladiator', elementId: 'justice', name: 'Gladiator', emoji: '🏛️', tint: 0xe04040,
      description: 'Two go in. You brought the spear.',
      showcase: 'justice-coliseum',
      gains: [
        'Spears thrown inside your Coliseum bounce off its wall, up to 3 times each',
        'It stands for 12 seconds instead of 8',
        'It comes back 30% sooner',
      ],
      costs: [
        'Flying burns 6 Willpower a second instead of 2',
        'Spear of Heaven deals 14 instead of 20',
      ],
      stats: { cooldowns: { 'justice-coliseum': 0.7 } },
    },
    {
      id: 'justice-samson', elementId: 'justice', name: 'Samson', emoji: '⛓️', tint: 0x9060f0,
      description: 'The building was load-bearing. So were you.',
      showcase: 'justice-bind',
      gains: [
        'Ripping out a wall brings the one facing it too, and they meet in the middle',
        'A ripped-out wall grows back in 9 seconds instead of 15',
        'Bind comes back 30% sooner',
      ],
      costs: [
        'Spear of Heaven deals 14 instead of 20',
        'Pillar of Flame burns for 4 seconds instead of 8',
      ],
      stats: { cooldowns: { 'justice-bind': 0.7 } },
    },
    {
      id: 'justice-martyr', elementId: 'justice', name: 'Martyr', emoji: '💙', tint: 0x38a8f0,
      description: 'Let them hit you. Keep count.',
      showcase: 'justice-sheer-will',
      gains: [
        'Sheer Will burns 6 Willpower a second instead of 10',
        'Being hit while it burns makes your next hit deal double, instead of 33% more',
      ],
      costs: [
        'The spear thrown behind a Spear Thrust deals 9 instead of 15',
        'Coliseum stands for 5 seconds instead of 8',
      ],
      stats: {},
    },

    // ── Dream ────────────────────────────────────────────────────────
    {
      id: 'dream-sleepwalker', elementId: 'dream', name: 'Sleepwalker', emoji: '🌙', tint: 0x38c880,
      description: 'It is nicer in there. Stay a while.',
      showcase: 'dream-delve',
      gains: [
        'In a dream, each claw swipe that lands puts 4 drowsiness back, so the dream lasts longer',
        'You move 60% faster in there instead of 35%',
      ],
      costs: [
        'Sandmen deal 3 a round instead of 4',
        'Nightmare costs 30% more to charge',
      ],
      stats: { cooldowns: { 'dream-nightmare': 1.3 } },
    },
    {
      id: 'dream-insomniac', elementId: 'dream', name: 'Insomniac', emoji: '☕', tint: 0xf0a030,
      description: 'Nobody is getting any sleep tonight.',
      showcase: 'dream-sandmen',
      gains: [
        'Sandmen hold 45 rounds instead of 30',
        'They reload in 3 seconds instead of 5',
        'They kick half as hard',
      ],
      costs: ['Pillow Fight and Sleep Tight add half as much drowsiness'],
      stats: {},
    },
    {
      id: 'dream-nightterror', elementId: 'dream', name: 'Night Terror', emoji: '👁️', tint: 0xe83848,
      description: 'It followed you out.',
      showcase: 'dream-nightmare',
      gains: [
        'Nightmare lasts 5 seconds instead of 3',
        'It needs 30 drowsiness instead of 50',
        'The nightmare that walks comes out when they are awake too',
      ],
      costs: [
        'Sleep runs out 60% faster',
        'Sandmen deal 3 a round instead of 4',
      ],
      stats: {},
    },

    // ── Paint (id `chalk`) ────────────────────────────────────────────────────────
    {
      id: 'chalk-doublecoat', elementId: 'chalk', name: 'Double Coat', emoji: '🧨', tint: 0xf0a828,
      description: 'Read the tin. It says two coats.',
      showcase: 'paint-orange',
      gains: [
        'A Volatile Orange line explodes twice: start to finish, then all the way back',
        'You paint it for 2.8 seconds instead of 2',
      ],
      costs: [
        'Splotches deal 30% less',
        'Still Life lasts 4.5 seconds instead of 7',
      ],
      stats: {},
    },
    {
      id: 'chalk-muralist', elementId: 'chalk', name: 'Muralist', emoji: '🧱', tint: 0x9860f0,
      description: 'Everyone is a critic. The wall answers.',
      showcase: 'paint-congeal',
      gains: [
        'A shot stopped by your Congealed Paint goes back as one of your splotches',
        'The wall stands for 10 seconds instead of 6',
        'You paint it for 2.5 seconds instead of 1.5',
      ],
      costs: [
        'Volatile Orange deals 4 a blast instead of 6',
        'Masterpiece costs 30% more to charge',
      ],
      stats: { cooldowns: { 'paint-masterpiece': 1.3 } },
    },
    {
      id: 'chalk-portraitist', elementId: 'chalk', name: 'Portraitist', emoji: '🖼️', tint: 0x30c8c0,
      description: 'Hold still. Not that you have a choice.',
      showcase: 'paint-still-life',
      gains: [
        'Still Life lasts 11 seconds instead of 7',
        'It comes back 25% sooner',
        'Your splotches hit whoever you painted 40% harder',
      ],
      costs: [
        'Congealed Paint stands for 3.5 seconds instead of 6',
        'Volatile Orange takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'paint-still-life': 0.75, 'paint-orange': 1.4 } },
    },

    // ── Magma ────────────────────────────────────────────────────────
    {
      id: 'magma-grapeshot', elementId: 'magma', name: 'Grapeshot', emoji: '💥', tint: 0x58c838,
      description: 'Aim is for people with less ammunition.',
      showcase: 'magma-blunder',
      gains: [
        'Blunderblast holds 3 charges instead of 2, each back in 2.4 seconds instead of 3',
        'Pellets that hit nobody leave a small pool of lava where they land',
      ],
      costs: [
        'Hotshot deals 18 a shot instead of 26',
        'The Limoncello ship has 130 hull instead of 200',
      ],
      stats: {},
    },
    {
      id: 'magma-grog', elementId: 'magma', name: 'Grog', emoji: '🍺', tint: 0xf0c028,
      description: 'Drink now, share the headache later.',
      showcase: 'magma-drink',
      gains: [
        'Nice Hot Drink leaves you Numb for 7 seconds instead of 5',
        'When it ends, half the damage you did not feel bursts out of you, up to 90',
      ],
      costs: [
        'Blunderblast charges take 4.5 seconds to come back instead of 3',
        'Unstable Core takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'magma-core': 1.4 } },
    },
    {
      id: 'magma-broadside', elementId: 'magma', name: 'Broadside', emoji: '🏴‍☠️', tint: 0x3888f0,
      description: 'All of them. At once.',
      showcase: 'magma-limoncello',
      gains: [
        'Lighting one of the ship\'s cannons lights all three',
        'The Limoncello ship has 300 hull instead of 200',
      ],
      costs: [
        'Blunderblast pellets deal 3 instead of 4',
        'Nice Hot Drink leaves you Numb for 3 seconds instead of 5',
      ],
      stats: {},
    },

    // ── Clay ────────────────────────────────────────────────────────
    {
      id: 'clay-wallcrawler', elementId: 'clay', name: 'Wallcrawler', emoji: '🪱', tint: 0x48c070,
      description: 'The middle of the room is for other people.',
      showcase: 'clay-slink',
      gains: [
        'Slink gives you 5 barrages instead of 3',
        'Their shards bounce off the first wall they reach, and can hit again',
        'It comes back 30% sooner',
      ],
      costs: [
        'Slam deals 13 instead of 20',
        'Fuse gives you 6 hits to live instead of 8',
      ],
      stats: { cooldowns: { 'clay-slink': 0.7 } },
    },
    {
      id: 'clay-shatter', elementId: 'clay', name: 'Shatter', emoji: '🏺', tint: 0x40b0f0,
      description: 'You break it, they buy it.',
      showcase: 'clay-rupture',
      gains: [
        'Rupture goes off three times in a row, 8 shards each',
        'All your shards deal 8 instead of 5',
      ],
      costs: [
        'Slam deals 13 instead of 20',
        'Slink takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'clay-slink': 1.4 } },
    },
    {
      id: 'clay-strata', elementId: 'clay', name: 'Strata', emoji: '🧱', tint: 0xa068e8,
      description: 'Chip away. See what happens.',
      showcase: 'clay-fuse',
      gains: [
        'Fused, you take 12 hits to break instead of 8',
        'Every hit you take while fused throws out 4 shards',
        'Fuse costs 25% less to charge',
      ],
      costs: [
        'Splitting throws 4 shards a layer instead of 6',
        'Slink gives you 2 barrages instead of 3',
      ],
      stats: { cooldowns: { 'clay-fuse': 0.75 } },
    },
  ],
};
