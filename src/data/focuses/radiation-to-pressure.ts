import type { FocusSet } from '../Focuses';

/** Focuses for `radiation`, `bind`, `gum`, `gluttony`, `pressure`. Rules and how-to: docs/claude/focuses.md. */
export const radiationToPressure: FocusSet = {
  homeHue: { radiation: 100, bind: 44, gum: 336, gluttony: 42, pressure: 12 },
  greyLift: { radiation: 0.25, bind: 0.3, gum: 0.25, gluttony: 0.4, pressure: 0.3 },
  focuses: [
    // ── Radiation ────────────────────────────────────────────────────────
    {
      id: 'radiation-quickscope', elementId: 'radiation', name: 'Quickscope', emoji: '🔭', tint: 0x38a8f8,
      description: 'Two will do.',
      showcase: 'radiation-railgun',
      gains: [
        'Two tracers call the railgun instead of three',
        'Tracers fly 25% faster',
        'A miss knocks one tracer off each enemy instead of all of them',
      ],
      costs: [
        'Barrage fires three rounds instead of five',
        'The Fallout Bunker has 50 HP instead of 75',
      ],
      stats: {},
    },
    {
      id: 'radiation-meltdown', elementId: 'radiation', name: 'Meltdown', emoji: '🏭', tint: 0xff7030,
      description: 'The bunker was never meant to last. Stand well back.',
      showcase: 'radiation-bunker',
      gains: [
        'When your bunker breaks or runs out, it blasts everyone within 170px for 20',
        'Half the damage it soaked is added to the blast, up to 58 in all',
        'The blast irradiates for 6 seconds',
        'Fallout Bunker comes back 25% sooner',
      ],
      costs: [
        'The railgun deals 35 instead of 50',
        'Barrage takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'radiation-bunker': 0.75, 'radiation-barrage': 1.4 } },
    },
    {
      id: 'radiation-exposure', elementId: 'radiation', name: 'Exposure', emoji: '🧪', tint: 0xd050f0,
      description: 'Dose them, then stand uncomfortably close.',
      showcase: 'radiation-baton',
      gains: [
        'Irradiated enemies within 200px of you take 6 damage a second',
        'Rod Baton reaches 120px instead of 92',
        'Rod Baton comes back 30% sooner',
      ],
      costs: [
        'The railgun deals 30 instead of 50',
        'Fallout Bunker takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'radiation-baton': 0.7, 'radiation-bunker': 1.4 } },
    },

    // ── Bind ────────────────────────────────────────────────────────
    {
      id: 'bind-maiden', elementId: 'bind', name: 'Iron Maiden', emoji: '📍', tint: 0xe84848,
      description: 'Miss on purpose. The walls have better aim.',
      showcase: 'bind-daggers',
      gains: [
        'Daggers stay in the wall for 9 seconds instead of 5',
        'Nine can be stuck at once instead of six',
        'A stuck dagger spits five fragments at a time instead of three',
      ],
      costs: [
        'Soul Link heals you half as fast',
        'Chain Claw takes 30% longer to come back',
      ],
      stats: { cooldowns: { 'bind-claw': 1.3 } },
    },
    {
      id: 'bind-choke', elementId: 'bind', name: 'Choke Chain', emoji: '🐕', tint: 0x38b8d8,
      description: 'Walk away. The chain would like them to heel.',
      showcase: 'bind-flog',
      gains: [
        'Positional Bind holds them for 6 seconds instead of 4',
        'They take 4 damage every half second while bound',
        'The curse you share with them is 50% stronger on them',
      ],
      costs: [
        'Chainbound Daggers deal 8 instead of 11',
        'Final Bind costs 25% more to charge',
      ],
      stats: { cooldowns: { 'bind-final': 1.25 } },
    },
    {
      id: 'bind-hatred', elementId: 'bind', name: 'Hatred', emoji: '😡', tint: 0x9848e8,
      description: 'Bleed on them. They will do the rest.',
      showcase: 'bind-final',
      gains: [
        'Final Bind lasts 8 seconds instead of 6',
        'What it sends back hits for 25% more',
        'A linked soul that dies lashes the nearest enemy for 15',
      ],
      costs: [
        'Linked souls take twice the damage you share with them',
        'Positional Bind takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'bind-flog': 1.4 } },
    },

    // ── Savor (id `gum`) ────────────────────────────────────────────────────────
    {
      id: 'gum-butcher', elementId: 'gum', name: 'Butcher', emoji: '🔪', tint: 0x4898e0,
      description: 'The kitchen is closed. The knives are not.',
      showcase: 'savor-cleave',
      gains: [
        'You carry four cleavers instead of three',
        'A cleaver bounces off the first wall it meets and flies on to the next',
        'It can cut everyone again on the way back, for 12',
      ],
      costs: [
        'Your plate holds three items instead of five',
        'Cook takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'savor-cook': 1.4 } },
    },
    {
      id: 'gum-five-star', elementId: 'gum', name: 'Five Star', emoji: '⭐', tint: 0xf0c828,
      description: 'Get the order right and never stop getting it right.',
      showcase: 'savor-serve',
      gains: [
        'Food you eat gives 40% stronger buffs and healing',
        'A meal that matches the order renews every buff you already have',
        'Customers wait 50% longer',
      ],
      costs: [
        'Cleave deals 15 instead of 22',
        'Lunch Rush costs 30% more to charge',
      ],
      stats: { cooldowns: { 'savor-lunch-rush': 1.3 } },
    },
    {
      id: 'gum-slow-roast', elementId: 'gum', name: 'Slow Roast', emoji: '🍖', tint: 0xf07028,
      description: 'Preheat. They will come to you.',
      showcase: 'savor-cook',
      gains: [
        'Your oven drags in enemies within 140px',
        'It holds them for 3 seconds instead of 2',
        'Cook comes back 20% sooner',
      ],
      costs: [
        'You carry two cleavers instead of three',
        'Customers give up 40% sooner',
      ],
      stats: { cooldowns: { 'savor-cook': 0.8 } },
    },

    // ── Wood (id `gluttony`) ────────────────────────────────────────────────────────
    {
      id: 'gluttony-brewmaster', elementId: 'gluttony', name: 'Brewmaster', emoji: '🍺', tint: 0x9860e8,
      description: 'Drink up. There is another one coming.',
      showcase: 'wood-oakbrew',
      gains: [
        'A full Oakbrew cooks in 1.8 seconds instead of 3',
        'Every brew is served with the next one on the menu, at half strength',
        'Getting hurt no longer spills the brew: you keep cooking',
        'With Mandrake: a full brew raises two, one for each cup',
      ],
      costs: [
        'You start with 100 Sap HP instead of 150',
        'Mend heals a third less, in every form',
      ],
      stats: {},
    },
    {
      id: 'gluttony-briar', elementId: 'gluttony', name: 'Briar', emoji: '🌹', tint: 0xe84860,
      description: 'A healer, mostly.',
      showcase: 'wood-mend',
      gains: [
        'A Mend thorn deals 10 to enemies it passes through (Snipe 20, Barrage 5, Shotgun 4)',
        'It flies on through allies and heals each one, instead of stopping at the first',
        'With Mandrake, your mandrakes fight, clawing enemies for 6. Brews make them stronger',
        'A thorn that hits a mandrake makes it attack twice as fast for 3 seconds',
      ],
      costs: [
        'Mend leaves allies regenerating for 1.5 seconds instead of 3',
        'Oakbrew takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'wood-oakbrew': 1.4 } },
    },
    {
      id: 'gluttony-deep-roots', elementId: 'gluttony', name: 'Deep Roots', emoji: '🌱', tint: 0x38b868,
      description: 'Most of you is underground. Stand on it.',
      showcase: 'wood-escape-root',
      gains: [
        'Escape Root stops at your cursor and grows a Cycle of Life circle there for 8 seconds',
        'In it: healing, 20% less damage taken, and 20% faster moves and attacks',
        'Two circles can stand at once',
      ],
      costs: [
        'Brews last 5 seconds instead of 8',
        'Eternal Regrowth takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'wood-eternal-regrowth': 1.4 } },
    },

    // ── Pressure ────────────────────────────────────────────────────────
    {
      id: 'pressure-jackhammer', elementId: 'pressure', name: 'Jackhammer', emoji: '🔨', tint: 0xf0c020,
      description: 'Land one and the next is already halfway there.',
      showcase: 'pressure-punch',
      gains: [
        'Pressure Punch charges 40% faster',
        'A punch that lands at 50 pressure or more starts your next one at 35',
        'Pressure from Build (mastery) counts for 50% more in a punch',
      ],
      costs: [
        'A full Seismic Slam holds them in the floor for 1.5 seconds instead of 3',
        'Pressure Point takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'pressure-point': 1.4 } },
    },
    {
      id: 'pressure-old-faithful', elementId: 'pressure', name: 'Old Faithful', emoji: '⛲', tint: 0x48b8e8,
      description: 'Goes off on schedule. You set the schedule.',
      showcase: 'pressure-release',
      gains: [
        'Release banks pressure twice as fast',
        'The jet turns to follow your aim',
        'It reaches 100px further',
        'Half the pressure Build (mastery) takes in is banked in Release as well',
      ],
      costs: [
        'Pressure Punch deals 30% less',
        'Exceed costs 30% more to charge',
      ],
      stats: { cooldowns: { 'pressure-exceed': 1.3 } },
    },
    {
      id: 'pressure-aftershock', elementId: 'pressure', name: 'Aftershock', emoji: '🌐', tint: 0xa868e8,
      description: 'The first one is only the warning.',
      showcase: 'pressure-slam',
      gains: [
        'Seismic Slam sends out two aftershocks, each 40px wider than the ring before it',
        'Each deals half the slam\'s damage',
        'After a full slam, each one drives them back into the floor',
        'Build (mastery) ends in an aftershock as strong as what it took in',
      ],
      costs: [
        'PainLock lasts half as long',
        'Exceed lasts 10 seconds instead of 15',
      ],
      stats: {},
    },
  ],
};
