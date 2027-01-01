import type { FocusSet } from '../Focuses';

/** Focuses for `conquest`, `passion`, `paper`, `death`, `fortune`. Rules and how-to: docs/claude/focuses.md. */
export const emotionToGold: FocusSet = {
  homeHue: { conquest: 5, passion: 46, paper: 43, death: 252, fortune: 43 },
  greyLift: { conquest: 0.25, paper: 0.4, death: 0.35 },
  focuses: [
    // ── Emotion (id `conquest`) ────────────────────────────────────────────────────────
    {
      id: 'conquest-despair', elementId: 'conquest', name: 'Despair', emoji: '😭', tint: 0x9060f0,
      description: 'Make them cry, then give them a reason to.',
      showcase: 'emotion-depress',
      gains: [
        'Each Stab on a crying enemy makes them cry 1.5 seconds longer, up to the full 8',
        'A crying enemy takes up to 80% more damage instead of 50%, the healthier you are than them',
      ],
      costs: [
        'Rile raises two knights instead of three (one fewer with Militarize)',
        'Euphoria takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'emotion-euphoria': 1.4 } },
    },
    {
      id: 'conquest-elation', elementId: 'conquest', name: 'Elation', emoji: '🐎', tint: 0x40c858,
      description: 'Charge. If it works, charge again.',
      showcase: 'emotion-euphoria',
      gains: [
        'Euphoria winds up in half a second instead of 1',
        'A charge that hits someone can be cast again at once, up to three in a row',
      ],
      costs: [
        'A charge deals 28 instead of 38',
        'Rile raises one knight instead of three (two fewer with Militarize)',
      ],
      stats: {},
    },
    {
      id: 'conquest-fervour', elementId: 'conquest', name: 'Fervour', emoji: '⚔️', tint: 0x4088f0,
      description: 'The army fights best at a funeral.',
      showcase: 'emotion-rile',
      gains: [
        'When a soldier falls, every soldier near it turns ecstatic for 4 seconds',
        'Rile raises four knights instead of three (one more with Militarize)',
      ],
      costs: [
        'Stab deals 9 instead of 14',
        'Depress lasts 5 seconds instead of 8',
      ],
      stats: {},
    },

    // ── Devotion (id `passion`) ────────────────────────────────────────────────────────
    {
      id: 'passion-baptist', elementId: 'passion', name: 'Baptist', emoji: '💧', tint: 0x3890f0,
      description: 'Everyone gets wet. Everyone gets saved.',
      showcase: 'passion-holy-water',
      gains: [
        'You carry three bottles of Holy Water instead of two',
        'One refills every 5 seconds instead of 7',
        'An enemy\'s first step into a puddle gives 8 faith at once',
      ],
      costs: [
        'Sermon\'s letters are worth a third less faith',
        'The crucifix guards 65px around it instead of 90',
      ],
      stats: {},
    },
    {
      id: 'passion-sanctuary', elementId: 'passion', name: 'Sanctuary', emoji: '⛪', tint: 0x48c068,
      description: 'Stand by the cross and let them waste their shots.',
      showcase: 'passion-crucifix',
      gains: [
        'The crucifix guards 130px around it instead of 90',
        'Every shot they fire into it gives them 4 faith instead of 1',
        'Standing inside it heals you 4 health a second',
      ],
      costs: [
        'Holy Hand Grenade is worth 28 faith instead of 45',
        'Ascendance costs 40% more to charge',
      ],
      stats: { cooldowns: { 'passion-ascendance': 1.4 } },
    },
    {
      id: 'passion-rapture', elementId: 'passion', name: 'Rapture', emoji: '🔥', tint: 0xf04838,
      description: 'The chariot is running a return service.',
      showcase: 'passion-ascendance',
      gains: [
        'Ascendance\'s chariot turns round and comes back along the line for another 40 faith',
        'It costs 25% less to charge',
      ],
      costs: [
        'A full Sermon looses 8 letters instead of 12',
        'Holy Hand Grenade is worth 30 faith instead of 45',
      ],
      stats: { cooldowns: { 'passion-ascendance': 0.75 } },
    },

    // ── Paper ────────────────────────────────────────────────────────
    {
      id: 'paper-kirigami', elementId: 'paper', name: 'Kirigami', emoji: '✂️', tint: 0xf05050,
      description: 'Folding is for people who are scared of scissors.',
      showcase: 'paper-shuriken',
      gains: [
        'You throw three shurikens in a fan, and each one spins in its own wall',
        'Their bleed lasts 8 seconds instead of 4',
      ],
      costs: [
        'Each shuriken cuts for 10 instead of 15',
        'Mâché Monsters scatters three instead of six',
      ],
      stats: {},
    },
    {
      id: 'paper-menagerie', elementId: 'paper', name: 'Menagerie', emoji: '👹', tint: 0x30c0a8,
      description: 'Shoot one and you wake the rest.',
      showcase: 'paper-mache',
      gains: [
        'Mâché Monsters scatters nine instead of six',
        'When a monster eats a shot, every monster within 130px gets up and charges with it',
      ],
      costs: [
        'A shuriken spins in the wall for 4 seconds instead of 8',
        'Climax costs 30% more to charge',
      ],
      stats: { cooldowns: { 'paper-climax': 1.3 } },
    },
    {
      id: 'paper-turner', elementId: 'paper', name: 'Page-Turner', emoji: '📖', tint: 0x6878f8,
      description: 'Never read the same page twice.',
      showcase: 'paper-storybook',
      gains: [
        'Turning the page makes your next click bigger, once every 3 seconds',
        'The Knight throws two swords, the Alien fires for 3.5 seconds, and the spike strikes five times',
      ],
      costs: [
        'Mâché Monsters scatters four instead of six',
        'Paper Shuriken takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'paper-shuriken': 1.4 } },
    },

    // ── Death ────────────────────────────────────────────────────────
    {
      id: 'death-swordsman', elementId: 'death', name: 'Swordsman', emoji: '🤺', tint: 0x4898f0,
      description: 'Every shot they fire is time they do not have.',
      showcase: 'death-riposte',
      gains: [
        'Each shot Riposte cuts brings midnight half a second closer, up to 4 seconds a cast',
        'It holds for 4 seconds instead of 3',
      ],
      costs: [
        'Disarm stuns for 0.6 seconds a stack instead of 1',
        'Amputate takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'death-amputate': 1.4 } },
    },
    {
      id: 'death-anatomist', elementId: 'death', name: 'Anatomist', emoji: '🥩', tint: 0xe83848,
      description: 'Why wait for midnight when you can start now?',
      showcase: 'death-amputate',
      gains: [
        'You can take three limbs off a body instead of two',
        'Amputate dashes 440px instead of 340',
        'It comes back 30% sooner',
      ],
      costs: [
        'Midnight takes 75 seconds to come instead of 60',
        'Riposte takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'death-amputate': 0.7, 'death-riposte': 1.5 } },
    },
    {
      id: 'death-broker', elementId: 'death', name: 'Broker', emoji: '🤝', tint: 0x48c070,
      description: 'Everything is negotiable except the ending.',
      showcase: 'death-deal',
      gains: [
        'An honoured Deal with Death brings midnight 16 seconds closer instead of 10',
        'The deal survives 80 damage instead of 50',
        'It costs 25% less to charge',
      ],
      costs: [
        'You throw two Styx Shurikens instead of three',
        'Riposte holds for 2 seconds instead of 3',
      ],
      stats: { cooldowns: { 'death-deal': 0.75 } },
    },

    // ── Gold (id `fortune`) ────────────────────────────────────────────────────────
    {
      id: 'fortune-factory', elementId: 'fortune', name: 'Factory', emoji: '🏭', tint: 0x48c050,
      description: 'Stay alive. The machines are doing the rest.',
      showcase: 'fortune-rebirth',
      gains: [
        'Your droppers drop 40% more often',
        'Rebirth leaves every dropper you have bought standing',
      ],
      costs: [
        'Fray throws 5 blades instead of 7',
        'Billiards throws three balls instead of five',
      ],
      stats: {},
    },
    {
      id: 'fortune-shark', elementId: 'fortune', name: 'Pool Shark', emoji: '🎱', tint: 0x4090f0,
      description: 'Never played before. Honest.',
      showcase: 'fortune-billiards',
      gains: [
        'Billiards throws seven balls instead of five',
        'The cane stays out for a second shot',
        'Fourteen balls can lie on the floor at once instead of ten',
      ],
      costs: [
        'Advance costs 14 gold instead of 10',
        'Heart of Gold takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'fortune-heart': 1.4 } },
    },
    {
      id: 'fortune-cardiac', elementId: 'fortune', name: 'Cardiac', emoji: '💔', tint: 0xf04878,
      description: 'Doctor\'s orders: do not move. At all.',
      showcase: 'fortune-heart',
      gains: [
        'A golden heart lasts 9 seconds instead of 6',
        'It gives out after a third less movement',
        'Every heart attack pays you 5 gold',
      ],
      costs: [
        'Your droppers drop 25% less often',
        'Fray throws 5 blades instead of 7',
      ],
      stats: {},
    },
  ],
};
