import type { FocusSet } from '../Focuses';

/** Focuses for `adrenaline`, `forsake`, `alkaline`, `harvest`, `alcohol`. Rules and how-to: docs/claude/focuses.md. */
export const adrenalineToAlcohol: FocusSet = {
  homeHue: { adrenaline: 12, forsake: 10, alkaline: 215, harvest: 275, alcohol: 280 },
  greyLift: { forsake: 0.3, alkaline: 0.4 },
  focuses: [
    // ── Adrenaline ────────────────────────────────────────────────────────
    {
      id: 'adrenaline-backnine', elementId: 'adrenaline', name: 'Back Nine', emoji: '⛳', tint: 0x40c060,
      description: 'Never aim at them. Aim at the wall behind them.',
      showcase: 'adr-putt',
      gains: [
        'Walls raise a golf ball\'s damage instead of lowering it: up to 2.2 times after five of them',
        'Walls no longer slow your golf balls down',
      ],
      costs: [
        'A golf ball that has hit no wall deals 44% less',
        'Batter Up takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'adr-batter': 1.4 } },
    },
    {
      id: 'adrenaline-playbook', elementId: 'adrenaline', name: 'Playbook', emoji: '🏈', tint: 0x4090f0,
      description: 'Cover one of them. The other two are also coming.',
      showcase: 'adr-touchdown',
      gains: [
        'When one receiver makes the catch, the others run at the enemy too and blow up for 14 each',
        'Touchdown comes back 20% sooner',
      ],
      costs: [
        'Golf balls deal 35% less',
        'Sk8r takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'adr-touchdown': 0.8, 'adr-sk8r': 1.5 } },
    },
    {
      id: 'adrenaline-thrasher', elementId: 'adrenaline', name: 'Thrasher', emoji: '🛹', tint: 0xe850b8,
      description: 'Hit them, stay on, go round again.',
      showcase: 'adr-sk8r',
      gains: [
        'A ram that lands keeps you on the board, helmet on, with half your combo',
        'You skate for 14 seconds instead of 10',
      ],
      costs: [
        'The bat hits enemies for 30% less',
        'Stamina comes back half as fast',
      ],
      stats: {},
    },

    // ── Forsake ───────────────────────────────────────────────────────────
    {
      id: 'forsake-keg', elementId: 'forsake', name: 'Powder Keg', emoji: '🧨', tint: 0xf0b028,
      description: 'Hit the dynamite with the drill. Trust the process.',
      showcase: 'forsake-dynamite',
      gains: [
        'A stick hit with the drill splits: two more fan out beside it and blow up for 10 each',
        'Dynamite comes back 25% sooner',
      ],
      costs: [
        'Infernal Drill runs for 1.5 seconds at most instead of 2.5',
        'Predestination takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'forsake-dynamite': 0.75, 'forsake-predestination': 1.4 } },
    },
    {
      id: 'forsake-mine', elementId: 'forsake', name: 'Strip Mine', emoji: '⛏️', tint: 0x38b8b0,
      description: 'Dig a hole. Fight from the bottom of it.',
      showcase: 'forsake-drill',
      gains: [
        'The drill hits 10% harder for every level deep the ground you stand on is, up to 90%',
        'It digs 60% faster',
      ],
      costs: [
        'Dynamite you throw deals 40% less',
        'Crawl of Sins takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'forsake-crawl': 1.5 } },
    },
    {
      id: 'forsake-damnation', elementId: 'forsake', name: 'Damnation', emoji: '🖐️', tint: 0xa060f0,
      description: 'Many hands make them suffer.',
      showcase: 'forsake-crawl',
      gains: [
        'Crawl of Sins starts with four hands instead of two, and can reach nine',
        'Every extra hand with a grip burns for 4 more a second, up to five hands',
        'A grip in the deep holds for 2.6 seconds instead of 1.8',
      ],
      costs: [
        'The drill deals 2 a hit instead of 3',
        'Dynamite takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'forsake-dynamite': 1.5 } },
    },

    // ── Alkaline ──────────────────────────────────────────────────────────
    {
      id: 'alkaline-handball', elementId: 'alkaline', name: 'Handball', emoji: '🧊', tint: 0xf09030,
      description: 'The cube always comes back. So does the bill.',
      showcase: 'alk-click',
      gains: [
        'Cubes gain power off the arena\'s walls as well as buildings, and bounce off five walls, not two',
        'A cube bounces off the first two enemies it hits instead of breaking',
      ],
      costs: [
        'Your troops, launchers and other guns deal 35% less',
        'Acid Spears deal 30% less',
      ],
      stats: {},
    },
    {
      id: 'alkaline-army', elementId: 'alkaline', name: 'Standing Army', emoji: '🪖', tint: 0xa868f0,
      description: 'You point. They do the rest.',
      showcase: 'alk-factory',
      gains: [
        'You can have twelve troops instead of eight, and four from each barracks instead of two',
        'Troops cost 40% less authority',
        'An Acid Spear\'s skull mark lasts 8 seconds instead of 5',
      ],
      costs: [
        'Cubes and spears deal 35% less',
        'Rocket launchers fire 50% slower',
      ],
      stats: {},
    },
    {
      id: 'alkaline-junta', elementId: 'alkaline', name: 'Junta', emoji: '📜', tint: 0xf03848,
      description: 'A short reign, and another one right after.',
      showcase: 'alk-q',
      gains: [
        'Dictatorship costs 500 authority instead of 1000',
        'Bombing Run drops six bombs instead of four',
      ],
      costs: [
        'Dictatorship lasts 15 seconds instead of 25',
        'Outside it, your troops, launchers and other guns deal 30% less',
      ],
      stats: {},
    },

    // ── Harvest ───────────────────────────────────────────────────────────
    {
      id: 'harvest-overgrowth', elementId: 'harvest', name: 'Overgrowth', emoji: '🌿', tint: 0x58c840,
      description: 'Plant one. Walk away. Regret it.',
      showcase: 'hrv-sow',
      gains: [
        'A fully grown Sow Corruption plant seeds another beside it every 9 seconds',
        'Your plants grow 40% faster',
        'Your garden holds 22 plants instead of 16',
      ],
      costs: [
        'A Sow Corruption seed that hits deals 6 instead of 12',
        'Seed Mortar takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'hrv-mortar': 1.4 } },
    },
    {
      id: 'harvest-bumpercrop', elementId: 'harvest', name: 'Bumper Crop', emoji: '💣', tint: 0xf08030,
      description: 'Watch your step. Then the next one.',
      showcase: 'hrv-mortar',
      gains: [
        'Seed Mortar launches eight seeds instead of five',
        'A mine that goes off sets off up to three near it, for 8 each',
        'Mines reload in 3.5 seconds instead of 5',
      ],
      costs: [
        'Harvest\'s knife deals 8 instead of 14',
        'Sow Corruption takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'hrv-sow': 1.4 } },
    },
    {
      id: 'harvest-skinwalker', elementId: 'harvest', name: 'Skinwalker', emoji: '💀', tint: 0x40c0e0,
      description: 'One cut, one stab, and something climbs out.',
      showcase: 'hrv-reap',
      gains: [
        'The knife pollinates an enemy it cuts, so a Ritual can follow at once',
        'The Mimic hunts for 28 seconds instead of 20',
        'It hits for 22 instead of 16',
      ],
      costs: [
        'Your garden holds 8 plants instead of 16',
        'Seed Mortar launches three seeds instead of five',
      ],
      stats: {},
    },

    // ── Alcohol ───────────────────────────────────────────────────────────
    {
      id: 'alcohol-flambe', elementId: 'alcohol', name: 'Flambé', emoji: '🔥', tint: 0xf07828,
      description: 'Pour first. Light second.',
      showcase: 'alcohol-molotov',
      gains: [
        'A puddle that catches fire flares up for 10 damage to an enemy in it, once every half second',
        'You carry three Molotovs instead of two',
        'Their fires burn for 8 seconds instead of 5',
      ],
      costs: [
        'Flask deals 7 instead of 11',
        'Auto-brewery gives you 5 drunkenness a second instead of 9',
      ],
      stats: {},
    },
    {
      id: 'alcohol-bender', elementId: 'alcohol', name: 'Bender', emoji: '🥊', tint: 0xf04058,
      description: 'It only ends if you stop hitting people.',
      showcase: 'alcohol-rage',
      gains: [
        'In Drunken Rage, every whip that lands gives you 4 drunkenness back',
        'The whip reaches a third further and sweeps 40% wider',
      ],
      costs: [
        'You carry one Molotov instead of two',
        'A thrown flask deals 8 instead of 11',
      ],
      stats: {},
    },
    {
      id: 'alcohol-openbar', elementId: 'alcohol', name: 'Open Bar', emoji: '🍸', tint: 0x30c098,
      description: 'Keep them drinking. The next one hurts more.',
      showcase: 'alcohol-flask',
      gains: [
        'Flasks deal 1% more for every point of drunkenness on the enemy, up to double',
        'Their puddles are 40% wider and last 10 seconds instead of 6.5',
      ],
      costs: [
        'Being drunk protects you half as much',
        'The flask whip deals 8 instead of 13',
      ],
      stats: {},
    },
  ],
};
