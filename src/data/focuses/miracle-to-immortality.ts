import type { FocusSet } from '../Focuses';

/** Focuses for `miracle`, `ink`, `quantum`, `mirror`, `immortality`. Rules and how-to: docs/claude/focuses.md. */
export const miracleToImmortality: FocusSet = {
  homeHue: { miracle: 48, ink: 50, quantum: 137, mirror: 215, immortality: 45 },
  greyLift: { miracle: 0.35, ink: 0.4, quantum: 0.25, mirror: 0.4 },
  focuses: [
    // ── Miracle ────────────────────────────────────────────────────────
    {
      id: 'miracle-karma', elementId: 'miracle', name: 'Karma', emoji: '☯️', tint: 0x34c884,
      description: 'Everything they throw at you comes back. Twice.',
      showcase: 'miracle-fortune',
      gains: [
        'A glowing shot rebounds off the wall as two',
        'Undeniable Fortune reaches 33% further',
        'Quantum Tunnel\'s aura lingers for 9 seconds instead of 5',
      ],
      costs: [
        'Never Twice strikes for 18 instead of 26',
        'Spontaneous Combustion takes 30% longer to come back',
      ],
      stats: { cooldowns: { 'miracle-combust': 1.3 } },
    },
    {
      id: 'miracle-third-strike', elementId: 'miracle', name: 'Third Strike', emoji: '🌩️', tint: 0x5c80ff,
      description: 'Once is chance. Twice is luck. Then there is this.',
      showcase: 'miracle-twice',
      gains: [
        'If the second bolt hits, a third lands on the same spot, three times as wide as the first',
        'Every bolt falls after 1.5 seconds instead of 2',
      ],
      costs: [
        'Undeniable Fortune takes 40% longer to come back',
        'Spontaneous Combustion explodes for 12 instead of 20',
      ],
      stats: { cooldowns: { 'miracle-fortune': 1.4 } },
    },
    {
      id: 'miracle-smithereens', elementId: 'miracle', name: 'Smithereens', emoji: '🧩', tint: 0xf0503c,
      description: 'Some assembly required.',
      showcase: 'miracle-combust',
      gains: [
        'Spontaneous Combustion leaves them in pieces for 4.2 seconds instead of 2.8',
        'The pieces explode again as they come back together, for 15',
        'You need 1.5 seconds without being hurt to cast it, not 3',
      ],
      costs: [
        'Hail Mary needs you at 30 health or less, not 50',
        'Quantum Tunnel takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'miracle-tunnel': 1.4 } },
    },

    // ── Ink ────────────────────────────────────────────────────────
    {
      id: 'ink-pinball', elementId: 'ink', name: 'Pinball', emoji: '🕹️', tint: 0x3c90f4,
      description: 'Aim is optional. Walls are not.',
      showcase: 'ink-skedaddle',
      gains: [
        'Every wall you bounce off adds 3 damage to Skedaddle\'s hit, up to 25',
        'It winds up twice as fast: 2.5 seconds of running is a full 5 second bounce',
      ],
      costs: [
        'Finger Guns deals 2 a shot instead of 3',
        'Ol\' 6 Ton takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'ink-anvil': 1.4 } },
    },
    {
      id: 'ink-slapstick', elementId: 'ink', name: 'Slapstick', emoji: '🍌', tint: 0xf0c028,
      description: 'The oldest joke there is, three at a time.',
      showcase: 'ink-banana',
      gains: [
        'Oooo Banana drops three peels in a fan instead of one',
        'Slipping on one deals 10 damage',
      ],
      costs: [
        'Skedaddle bounces for 3 seconds at most, not 5',
        'Foux World costs 30% more to charge',
      ],
      stats: { cooldowns: { 'ink-foux-world': 1.3 } },
    },
    {
      id: 'ink-acme', elementId: 'ink', name: 'Acme', emoji: '📦', tint: 0xf0503c,
      description: 'Satisfaction not guaranteed. Impact is.',
      showcase: 'ink-anvil',
      gains: [
        'Ol\' 6 Ton takes 1.5 seconds to haul out instead of 3',
        'It bounces once, away from you, and lands again for 20',
      ],
      costs: [
        'You can only hold it for 2 seconds before it crushes you, not 3',
        'Oooo Banana takes 60% longer to come back',
      ],
      stats: { cooldowns: { 'ink-banana': 1.6 } },
    },

    // ── Splice (id `quantum`): only its own five, and no plain stats, so nothing reaches what it carries ──
    {
      id: 'quantum-dominion', elementId: 'quantum', name: 'Dominion', emoji: '🏴', tint: 0xa464f4,
      description: 'Inside the line is yours. So is wherever you draw it next.',
      showcase: 'splice-domination',
      gains: [
        'Domination Zone is 26% wider',
        'Moving it caves in the old one, dealing 25 to everyone inside',
      ],
      costs: [
        'Splice deals 14 instead of 20 while you stand outside your zone',
        'Death by a Million Cuts reaches 27% less far when cast outside it',
      ],
      stats: {},
    },
    {
      id: 'quantum-quarry', elementId: 'quantum', name: 'Quarry', emoji: '⛏️', tint: 0xf09430,
      description: 'The floor is ammunition.',
      showcase: 'splice-divide',
      gains: [
        'A piece slammed down by Area Divide hits 30% harder, up to 120 instead of 95',
        'It cracks the floor where it lands: three cuts that hurt foes who cross them for 6 seconds',
      ],
      costs: [
        'Splice deals 14 instead of 20',
        'Graft reaches 37% less far outside your zone',
      ],
      stats: {},
    },
    {
      id: 'quantum-blender', elementId: 'quantum', name: 'Blender', emoji: '🌪️', tint: 0xf44878,
      description: 'Keep cutting and it keeps spinning.',
      showcase: 'splice-cuts',
      gains: [
        'You keep 80% of your speed in Death by a Million Cuts, not 35%',
        'Every Splice that lands during it adds half a second, up to 9 seconds in all',
      ],
      costs: [
        'Area Divide\'s slam deals 30% less',
        'You split around a shot every 14 seconds instead of 8',
      ],
      stats: {},
    },

    // ── Mirror: how it copies, never what (no plain stats: they would lapse while a copy is live) ──
    {
      id: 'mirror-fractal', elementId: 'mirror', name: 'Fractal', emoji: '❄️', tint: 0x9c62f4,
      description: 'A copy of a copy of a copy of a copy.',
      showcase: 'mir-flare',
      gains: [
        'Every split in Distorted Fractal goes three ways instead of two',
      ],
      costs: [
        'Everything you copy takes 30% longer to come back',
        'Positional Reflect takes 11 seconds to come back instead of 7',
      ],
      stats: {},
    },
    {
      id: 'mirror-looking-glass', elementId: 'mirror', name: 'Looking Glass', emoji: '🔎', tint: 0x28c8a4,
      description: 'Step through it. Leave the sharp bits behind.',
      showcase: 'mir-leech',
      gains: [
        'Positional Reflect comes back in 3.5 seconds instead of 7',
        'It cuts for 18 instead of 8, and 36% further out',
        'Both ends throw out a ring of six glass shards that split as they fly',
      ],
      costs: [
        'Distorted Fractal takes 40% longer to come back',
        'Biggest Flattery costs as much as their ultimate does, with no discount',
      ],
      stats: {},
    },
    {
      id: 'mirror-gilded', elementId: 'mirror', name: 'Gilded', emoji: '🖼️', tint: 0xf4a02c,
      description: 'The original was fine. Yours is better.',
      showcase: 'mir-swap',
      gains: [
        'You can hold four Mirror Alterations at once instead of three',
        'You start every fight with Twin Pane already on',
        'You can add another every 6 seconds instead of 10',
      ],
      costs: [
        'Distorted Fractal takes 40% longer to come back',
        'Positional Reflect no longer cuts anyone',
      ],
      stats: {},
    },

    // ── Immortality ────────────────────────────────────────────────────────
    {
      id: 'immortality-legion', elementId: 'immortality', name: 'Legion', emoji: '🛡️', tint: 0x4c90f8,
      description: 'There is always another one.',
      showcase: 'imm-click',
      gains: [
        'Champions cost 40% less power, before mods',
        'Each one after the first hits 8% harder than the last, up to 40%',
      ],
      costs: [
        'Champions have 30% less health',
        'Martyrdom costs 40% more to charge',
      ],
      stats: { cooldowns: { 'imm-q': 1.4 } },
    },
    {
      id: 'immortality-paragon', elementId: 'immortality', name: 'Paragon', emoji: '🏛️', tint: 0x34c47c,
      description: 'Send your best, and make them last.',
      showcase: 'imm-e',
      gains: [
        'Champions have 35% more health',
        'You win back 3 power a second while one is on the field, up to 200 in a fight',
      ],
      costs: [
        'Champions and their mods cost 30% more power',
        'Martyrdom deals 40% less',
      ],
      stats: {},
    },
    {
      id: 'immortality-swansong', elementId: 'immortality', name: 'Swansong', emoji: '🕯️', tint: 0xf4503c,
      description: 'They knew what they signed up for.',
      showcase: 'imm-q',
      gains: [
        'Martyrdom reaches 35% further',
        'It costs half as much to charge, and goes off in 0.6 seconds instead of 1',
        'A champion who dies to it gives you back 30 power',
      ],
      costs: [
        'Everything else your champions do deals 25% less',
        'Champions walk 15% slower',
      ],
      stats: { speed: 0.85, cooldowns: { 'imm-q': 0.5 } },
    },
  ],
};
