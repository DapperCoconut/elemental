import type { FocusSet } from '../Focuses';

/** Focuses for `wax`, `illusion`, `depths`, `ruin`, `dune`. Rules and how-to: docs/claude/focuses.md. */
export const waxToSand: FocusSet = {
  homeHue: { wax: 43, illusion: 277, depths: 186, ruin: 8, dune: 41 },
  greyLift: { ruin: 0.3 },
  focuses: [
    // ── Wax ────────────────────────────────────────────────────────
    {
      id: 'wax-drone', elementId: 'wax', name: 'Drone', emoji: '🛩️', tint: 0x30b0f0,
      description: 'Do not go yourself. Send someone.',
      showcase: 'wax-bee-swarm',
      gains: [
        'Swarm sends eight bees instead of five',
        'Once there, they chase any enemy within 150 of them',
      ],
      costs: [
        'Bees in formation sting 40% less',
        'Each bee in Pincher deals 3 instead of 5',
      ],
      stats: {},
    },
    {
      id: 'wax-honeypot', elementId: 'wax', name: 'Honeypot', emoji: '🍯', tint: 0xf05890,
      description: 'It looks like a gift. It is not a gift.',
      showcase: 'wax-cluster-comb',
      gains: [
        'A Cluster Comb always splits when it bursts, and once more than its honey would, up to three times',
        'It brews honey twice as fast',
        'It has 50 health instead of 25',
      ],
      costs: [
        'Pincher takes 40% longer to come back',
        'Queen Bee costs 30% more to charge',
      ],
      stats: { cooldowns: { 'wax-pincher': 1.4, 'wax-queen-bee': 1.3 } },
    },
    {
      id: 'wax-monarch', elementId: 'wax', name: 'Monarch', emoji: '👸', tint: 0x9058f0,
      description: 'Long may she reign. The rest are replaceable.',
      showcase: 'wax-queen-bee',
      gains: [
        'Queen Bee lasts 15 seconds instead of 10',
        'While she reigns, a dead bee hatches at half health every 1.5 seconds',
        'She costs 25% less to charge',
      ],
      costs: [
        'Without her, Swarm sends three bees instead of five',
        'Flee takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'wax-queen-bee': 0.75, 'wax-flee': 1.5 } },
    },

    // ── Illusion ────────────────────────────────────────────────────────
    {
      id: 'illusion-kaleidoscope', elementId: 'illusion', name: 'Kaleidoscope', emoji: '🔮', tint: 0x30b8f0,
      description: 'One of these is real. It hardly matters which.',
      showcase: 'illusion-veil',
      gains: [
        'An Illusion Veil fans nine illusion bullets around a Crack Shot instead of five',
        'Illusions that reach a wall send a small crack at the enemy for 3',
      ],
      costs: [
        'Crack Shot hits for 14 instead of 20',
        'Illusion Dance costs 30% more to charge',
      ],
      stats: { cooldowns: { 'illusion-dance': 1.3 } },
    },
    {
      id: 'illusion-double', elementId: 'illusion', name: 'Body Double', emoji: '👥', tint: 0xf0b030,
      description: 'Your clone does the dangerous parts.',
      showcase: 'illusion-guise',
      gains: [
        'Guise lasts 5 seconds instead of 3',
        'The clone pays back 40% of what it was hit for instead of 20%',
        'It bursts when it goes, for 25 damage to anyone close',
      ],
      costs: [
        'An Illusion Veil hangs for 4 seconds instead of 6',
        'Relocate takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'illusion-relocate': 1.4 } },
    },
    {
      id: 'illusion-quickchange', elementId: 'illusion', name: 'Quick Change', emoji: '🎩', tint: 0x60d048,
      description: 'Arrive, shoot, be somewhere else.',
      showcase: 'illusion-relocate',
      gains: [
        'After any teleport, your next Crack Shot within 3 seconds fires three bullets',
        'Relocate comes back twice as fast',
        'Illusion Dance moves you every 2 seconds instead of 3',
      ],
      costs: [
        'Cracks deal 5 instead of 10',
        'Illusion Veil takes 50% longer to come back',
      ],
      stats: { cooldowns: { 'illusion-relocate': 0.5, 'illusion-veil': 1.5 } },
    },

    // ── Depths ────────────────────────────────────────────────────────
    {
      id: 'depths-redtide', elementId: 'depths', name: 'Red Tide', emoji: '🦠', tint: 0xf04838,
      description: 'The water has gone bad. They still have to breathe it.',
      showcase: 'dpt-eutrophication',
      gains: [
        'Eutrophication sprays ten shots instead of seven',
        'Up to twelve clumps can stick instead of eight, draining air up to 2.5 times as fast',
        'They have to move twice as far to shake one off',
      ],
      costs: [
        'Sawtooth Shredder grinds for 1.4 seconds instead of 2.6',
        'Release the Kraken costs 30% more to charge',
      ],
      stats: { cooldowns: { 'dpt-kraken': 1.3 } },
    },
    {
      id: 'depths-trawler', elementId: 'depths', name: 'Trawler', emoji: '🎣', tint: 0xf0a828,
      description: 'Always one line in the water.',
      showcase: 'dpt-angler',
      gains: [
        'Angler lands a catch in 1.5 seconds instead of 3',
        'Every catch can be used twice',
      ],
      costs: [
        'Eutrophication sprays four shots instead of seven',
        'Tentacle Thrash takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'dpt-thrash': 1.4 } },
    },
    {
      id: 'depths-bait', elementId: 'depths', name: 'Live Bait', emoji: '🫧', tint: 0xb058f0,
      description: 'Stay very still. Let them come up for air.',
      showcase: 'dpt-sawtooth',
      gains: [
        'Standing still fades you out in 0.9 seconds instead of 2.2',
        'Three false bubbles wait around you instead of one',
        'Your strike on whoever takes one leaves a Sawtooth in them',
      ],
      costs: [
        'Eutrophication shots deal 2 instead of 4',
        'Release the Kraken costs 40% more to charge',
      ],
      stats: { cooldowns: { 'dpt-kraken': 1.4 } },
    },

    // ── Ruin ────────────────────────────────────────────────────────
    {
      id: 'ruin-buzzsaw', elementId: 'ruin', name: 'Buzzsaw', emoji: '🪚', tint: 0x3f98f0,
      description: 'It comes back. Mind your own neck.',
      showcase: 'ruin-shred',
      gains: [
        'Shred Slice comes back off two walls, and can cut the same target each time',
        'Every shot it tears up adds 4 to its damage, up to 20',
      ],
      costs: [
        'Its cuts start at 12 damage instead of 15',
        'Unstoppable Decay costs 35% more to charge',
      ],
      stats: { cooldowns: { 'ruin-decay': 1.35 } },
    },
    {
      id: 'ruin-impaler', elementId: 'ruin', name: 'Impaler', emoji: '🗡️', tint: 0x60c840,
      description: 'There is always a wall. Introduce them.',
      showcase: 'ruin-skewer',
      gains: [
        'Whoever is on the Rusty Skewer when it hits a wall takes 18 more damage',
        'It rusts 18% of their health instead of 10%',
        'It comes back 40% sooner',
      ],
      costs: [
        'Lockdown holds for 10 seconds instead of 20',
        'Spikes of Ruin takes 3 seconds to go off instead of 2',
      ],
      stats: { cooldowns: { 'ruin-skewer': 0.6 } },
    },
    {
      id: 'ruin-epicentre', elementId: 'ruin', name: 'Epicentre', emoji: '🌋', tint: 0xa050f0,
      description: 'Walk toward them. Keep walking.',
      showcase: 'ruin-spikes',
      gains: [
        'Spikes of Ruin erupts three times, a second apart',
        'You move 25% faster until the last one',
      ],
      costs: [
        'Shred Slice deals 11 instead of 15',
        'Rusty Skewer takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'ruin-skewer': 1.4 } },
    },

    // ── Sand (id `dune`) ────────────────────────────────────────────────────────
    {
      id: 'dune-airborne', elementId: 'dune', name: 'Airborne', emoji: '🤸', tint: 0x4090f0,
      description: 'Feet off the floor before you touch the trigger.',
      showcase: 'dune-striker',
      gains: [
        'Firing Sand Striker in the air adds 10 damage instead of 5',
        'A hit from the air loads the next shot 35% sooner',
      ],
      costs: [
        'Fired from the floor, it deals 20 instead of 30',
        'A woken pyramid stays awake for 9 seconds instead of 15',
      ],
      stats: {},
    },
    {
      id: 'dune-pharaoh', elementId: 'dune', name: 'Pharaoh', emoji: '🔺', tint: 0xa058e8,
      description: 'Climb once. Be worshipped for a while.',
      showcase: 'dune-pyramid',
      gains: [
        'A Cursed Pyramid is three pillars shorter',
        'It stays awake for 18 seconds instead of 15',
        'While it is awake, every Sand Striker hit makes it fire at that target too',
      ],
      costs: [
        'Sand Striker starts at 22 damage instead of 30',
        'Sandstone Ruins takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'dune-ruins': 1.4 } },
    },
    {
      id: 'dune-caravan', elementId: 'dune', name: 'Caravan', emoji: '🐪', tint: 0x28c890,
      description: 'Lay the road, then fight along it.',
      showcase: 'dune-sandwalk',
      gains: [
        'A Sandwalk lasts 9 seconds instead of 6, comes back 40% sooner, and you can have two',
        'On any deck, even on the floor, Sand Striker gets its platform bonus and reloads 40% faster',
      ],
      costs: [
        'The golden orb lasts 4 seconds instead of 8',
        'Cursed Pyramid takes 40% longer to come back',
      ],
      stats: { cooldowns: { 'dune-sandwalk': 0.6, 'dune-pyramid': 1.4 } },
    },
  ],
};
