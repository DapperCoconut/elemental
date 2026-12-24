import type { FocusSet } from '../Focuses';

/** Focuses for `cloth`, `marrow`, `tempest`, `myth`, `psychic`. Rules and how-to: docs/claude/focuses.md. */
export const clothToPsychic: FocusSet = {
  homeHue: { cloth: 350, marrow: 350, tempest: 214, myth: 253, psychic: 45 },
  greyLift: { marrow: 0.25, tempest: 0.25, psychic: 0.4 },
  focuses: [
    // ── Cloth ────────────────────────────────────────────────────────
    {
      id: 'cloth-haberdasher', elementId: 'cloth', name: 'Haberdasher', emoji: '🪡', tint: 0x4090f0,
      description: 'You did not lose a needle. You know exactly where it is.',
      showcase: 'cloth-needle-nexus',
      gains: [
        'A thrown needle goes straight through whoever it hits, so you can pull it out and throw it again',
        'Needle Nexus drops five needles instead of three',
        'You can keep ten lying about instead of six',
      ],
      costs: [
        'A Scarf Hand punch deals 12 instead of 20',
        'Pincushion takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'cloth-pincushion': 1.5 } },
    },
    {
      id: 'cloth-ragdoll', elementId: 'cloth', name: 'Ragdoll', emoji: '🪆', tint: 0xf0a828,
      description: 'One wall is a start.',
      showcase: 'cloth-constraining-cloth',
      gains: [
        'A bound body bounces off the first wall into the opposite one, for 30 damage at each',
        'Constraining Cloth binds for 8 seconds instead of 5',
        'It comes back 30% sooner',
      ],
      costs: [
        'A thrown needle deals 16 instead of 26',
        'Pincushions hold half as many pins',
      ],
      stats: { cooldowns: { 'cloth-constraining-cloth': 0.7 } },
    },
    {
      id: 'cloth-voodoo', elementId: 'cloth', name: 'Voodoo', emoji: '📌', tint: 0x48c868,
      description: 'Go on. Hit me.',
      showcase: 'cloth-pincushion',
      gains: [
        'Walking into your pincushion arms you for five hits instead of three',
        'Each of those hits stabs back for 18 instead of 12',
        'It also sets your pincushion off, wherever it stands',
      ],
      costs: [
        'Needle Nexus drops two needles instead of three',
        'Burning Man costs 30% more to charge',
      ],
      stats: { cooldowns: { 'cloth-burning-man': 1.3 } },
    },

    // ── Marrow ────────────────────────────────────────────────────────
    {
      id: 'marrow-vaccine', elementId: 'marrow', name: 'Vaccine', emoji: '💉', tint: 0x30b8e8,
      description: 'Point at it. The cells will do the rest.',
      showcase: 'marrow-antibody',
      gains: [
        'An antibody that lands makes your nearest cell in reach of them bite at once, up to once a second',
        'Fourteen antibodies fit on one body instead of ten',
      ],
      costs: [
        'Mastacre costs 30% more to charge',
        'Dendricles takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'marrow-mastacre': 1.3, 'marrow-dendricles': 1.4 } },
    },
    {
      id: 'marrow-burnout', elementId: 'marrow', name: 'Burnout', emoji: '🕸️', tint: 0xa0d028,
      description: 'They were always going to die. Now it is a schedule.',
      showcase: 'marrow-neutralize',
      gains: [
        'A neutrophil bursts into its web by itself on its third hit',
        'Its web lasts 9 seconds instead of 6 and deals 8 a second instead of 5',
        'Neutralize comes back 30% sooner',
      ],
      costs: [
        'Macrophages have 50 HP instead of 85',
        'Mastacre costs 30% more to charge',
      ],
      stats: { cooldowns: { 'marrow-neutralize': 0.7, 'marrow-mastacre': 1.3 } },
    },
    {
      id: 'marrow-anaphylaxis', elementId: 'marrow', name: 'Anaphylaxis', emoji: '🤧', tint: 0xf09030,
      description: 'A severe overreaction, on purpose.',
      showcase: 'marrow-mastacre',
      gains: [
        'Mastacre releases seven mast cells instead of five',
        'Each blast sticks two antibodies to everyone it catches',
        'It costs 25% less to charge',
      ],
      costs: [
        'A thrown antibody deals 6 instead of 12',
        'Neutralize takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'marrow-mastacre': 0.75, 'marrow-neutralize': 1.4 } },
    },

    // ── Tempest ────────────────────────────────────────────────────────
    {
      id: 'tempest-squall', elementId: 'tempest', name: 'Squall', emoji: '💨', tint: 0xf08030,
      description: 'Find a wall. Introduce them to it. Repeat.',
      showcase: 'tempest-gale',
      gains: [
        'Gale Burst holds four charges instead of two',
        'You earn one back every 160px instead of 240px',
        'Blowing someone into a wall hands a charge straight back',
      ],
      costs: [
        'Your landings deal half damage',
        'Final Forecast costs 30% more to charge',
      ],
      stats: { cooldowns: { 'tempest-forecast': 1.3 } },
    },
    {
      id: 'tempest-slipstream', elementId: 'tempest', name: 'Slipstream', emoji: '🌬️', tint: 0x38c880,
      description: 'The floor is going somewhere. So are they.',
      showcase: 'tempest-front',
      gains: [
        'Four wind fronts at a time instead of two',
        'They carry everyone 47% faster',
        'An enemy on the ground in one takes 8 damage every half second',
      ],
      costs: [
        'Gale Burst deals 40% less',
        'Kick Blast takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'tempest-kick': 1.5 } },
    },
    {
      id: 'tempest-skydiver', elementId: 'tempest', name: 'Skydiver', emoji: '🪂', tint: 0xf050a0,
      description: 'It is not the fall. It is everything about the fall.',
      showcase: 'tempest-updraft',
      gains: [
        'Every landing leaves a fresh current under you to ride back up',
        'Updraft throws you up 25% harder',
        'A landing deals up to 60 instead of 40',
      ],
      costs: [
        'Gale Burst holds one charge instead of two',
        'Summon Front takes 60% longer to come back',
      ],
      stats: { cooldowns: { 'tempest-front': 1.6 } },
    },

    // ── Myth ────────────────────────────────────────────────────────
    {
      id: 'myth-morningstar', elementId: 'myth', name: 'Morningstar', emoji: '🌟', tint: 0xf0b428,
      description: 'Stand at exactly the right distance. Stay there.',
      showcase: 'myth-whip',
      gains: [
        'A star mace hit leaves a phantom mace circling there, no Echo Shard needed (three at most)',
        'Phantom maces circle for 5 seconds instead of 3',
        'The star mace deals 30 instead of 24',
      ],
      costs: [
        'Truth Breaker\'s slash deals 14 instead of 22',
        'Final Destiny costs 30% more to charge',
      ],
      stats: { cooldowns: { 'myth-destiny': 1.3 } },
    },
    {
      id: 'myth-duelist', elementId: 'myth', name: 'Duelist', emoji: '🤺', tint: 0x30c8a0,
      description: 'Let them swing first.',
      showcase: 'myth-determination',
      gains: [
        'Parry holds for 0.8 seconds instead of 0.5',
        'Every hit you parry earns an Echo Shard',
        'The riposte deals 50 instead of 35',
      ],
      costs: [
        'The star mace deals 16 instead of 24 and stuns for half as long',
        'Beast of Myth takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'myth-beast': 1.4 } },
    },
    {
      id: 'myth-highnoon', elementId: 'myth', name: 'High Noon', emoji: '🔫', tint: 0xf05038,
      description: 'Every legend ends the same way. Loudly.',
      showcase: 'myth-destiny',
      gains: [
        'Final Destiny lasts 22 seconds instead of 15 and costs 25% less to charge',
        'A Hunter Rifle headshot does double damage instead of half as much again',
        'Pistol hits stack up to 30% vulnerability instead of 20%',
      ],
      costs: [
        'Truth Breaker takes 40% longer to come back',
        'Beast of Myth takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'myth-destiny': 0.75, 'myth-truth': 1.4, 'myth-beast': 1.4 } },
    },

    // ── Psychic ────────────────────────────────────────────────────────
    {
      id: 'psychic-promotion', elementId: 'psychic', name: 'Promotion', emoji: '♟️', tint: 0x38a8f0,
      description: 'Every pawn has ambitions.',
      showcase: 'psychic-en-passant',
      gains: [
        'Every third pawn that lasts its 3 seconds becomes a knight, bishop or rook for 5 more',
        'Pawns step up to 180px instead of 130px',
      ],
      costs: [
        'Bisharp, Knightly Mandate and Rook Battery take 40% longer to come back',
        'Queen costs 30% more to charge',
      ],
      stats: { cooldowns: { 'psychic-bishop': 1.4, 'psychic-knight': 1.4, 'psychic-rook': 1.4, 'psychic-queen': 1.3 } },
    },
    {
      id: 'psychic-blitz', elementId: 'psychic', name: 'Blitz', emoji: '⏱️', tint: 0xf07030,
      description: 'Think later. Move now.',
      showcase: 'psychic-knight',
      gains: [
        'A piece can move again after 0.9 seconds instead of 2',
        'Every move buys that piece another second on the board, up to six',
      ],
      costs: [
        'Auras are worth 8% instead of 15%, and the Queen\'s 24% instead of 45%',
        'A pawn captures for 10 instead of 16',
      ],
      stats: {},
    },
    {
      id: 'psychic-matriarch', elementId: 'psychic', name: 'Matriarch', emoji: '👑', tint: 0xe050c8,
      description: 'Long live her.',
      showcase: 'psychic-queen',
      gains: [
        'Queen lasts 22 seconds instead of 15',
        'Every move she makes leaves a pawn behind, capturing in the direction she went',
        'It costs 25% less to charge',
      ],
      costs: [
        'Bishops, knights and rooks stand for 5 seconds instead of 8',
        'En Passant takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'psychic-queen': 0.75, 'psychic-en-passant': 1.5 } },
    },
  ],
};
